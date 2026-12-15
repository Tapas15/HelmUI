import { inflateSync } from "node:zlib";
import { ocrConfig } from "../config/env.js";
import { mintOcrArtifactToken, buildInternalOcrArtifactUrl } from "./ocr-artifacts.js";
import { getOcrJob, getOcrJobBySubmission, getOcrJobResult, submitOcrJob } from "./ocr-client.js";
import { buildOptionsHash, buildOcrSubmissionId, computeOcrResultHash, defaultOcrOptions, normalizePageRange, type OcrPageRange, type OcrResultResponse } from "./ocr-contract.js";

export type ExtractedPage = { pageNumber: number; sourceRef: string; text: string; charCount: number };
export type ExtractionResult = { markdown: string; pages: ExtractedPage[]; pageCount: number; charCount: number; warnings: string[]; extractor: string; ocr?: { submissionId?: string; remoteJobId?: string; resultHash?: string; modelVersion?: string; pipelineVersion?: string } };

function decodePdfString(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== "\\") { out += ch; continue; }
    i++;
    const n = s[i];
    if (n === undefined) break;
    if (n === "n") out += "\n";
    else if (n === "r") out += "\r";
    else if (n === "t") out += "\t";
    else if (n === "b") out += "\b";
    else if (n === "f") out += "\f";
    else if (n === "(" || n === ")" || n === "\\") out += n;
    else if (n >= "0" && n <= "7") {
      let oct = n;
      for (let k = 0; k < 2; k++) {
        const nx = s[i + 1];
        if (nx >= "0" && nx <= "7") { oct += nx; i++; } else break;
      }
      out += String.fromCharCode(parseInt(oct, 8));
    } else out += n;
  }
  return out;
}

function decodeHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  const even = clean.length % 2 === 0 ? clean : clean + "0";
  const bytes: number[] = [];
  for (let i = 0; i < even.length; i += 2) bytes.push(parseInt(even.slice(i, i + 2), 16) || 0);
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    return out;
  }
  if (bytes.some(b => b === 0)) {
    let out = "";
    for (let i = 0; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    if (out.trim()) return out;
  }
  return Buffer.from(bytes).toString("latin1");
}

function extractTextFromContentStream(content: string): string {
  const parts: string[] = [];
  const tjArray = /\[((?:\([^()\\]*(?:\\.[^()\\]*)*\)|<[^>]*>|\s|-?\d+\.?\d*)*)\]\s*TJ/g;
  let m: RegExpExecArray | null;
  while ((m = tjArray.exec(content))) {
    const inner = m[1];
    const strRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([^>]*)>/g;
    let sm: RegExpExecArray | null;
    let chunk = "";
    while ((sm = strRe.exec(inner))) chunk += sm[1] !== undefined ? decodePdfString(sm[1]) : decodeHexString(sm[2] || "");
    if (chunk.trim()) parts.push(chunk);
  }
  const tjSingle = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(Tj|'|")/g;
  while ((m = tjSingle.exec(content))) {
    const t = decodePdfString(m[1]);
    if (m[2] === "'" || m[2] === '"') parts.push("\n");
    if (t) parts.push(t);
  }
  const tjHex = /<([^>]*)>\s*Tj/g;
  while ((m = tjHex.exec(content))) { const t = decodeHexString(m[1] || ""); if (t) parts.push(t); }
  if (parts.length === 0) {
    const loose = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    while ((m = loose.exec(content))) { const t = decodePdfString(m[1]); if (t.trim() && /[\p{L}\p{N}]/u.test(t)) parts.push(t.trim()); }
  }
  return parts.join(" ").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
}

function tryInflate(buf: Buffer): string | null {
  try { return inflateSync(buf).toString("latin1"); } catch {}
  try { return inflateSync(buf.subarray(2)).toString("latin1"); } catch {}
  return null;
}

function extractObjectStreamsById(pdf: Buffer): Map<number, string> {
  const latin = pdf.toString("latin1");
  const out = new Map<number, string>();
  const re = /(\d+)\s+\d+\s+obj([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(latin))) {
    const id = Number(m[1]);
    const body = m[2];
    const sm = body.match(/stream\r?\n([\s\S]*?)\r?\n?endstream/);
    if (!sm) continue;
    const raw = Buffer.from(sm[1], "latin1");
    const isFlate = /\/Filter\s*(\/FlateDecode|\[.*\/FlateDecode.*\])/.test(body.slice(0, sm.index || 0));
    let decoded = raw.toString("latin1");
    if (isFlate) { const inf = tryInflate(raw); if (inf != null) decoded = inf; }
    out.set(id, decoded);
  }
  return out;
}

function extractAllStreams(pdf: Buffer): string[] {
  const latin = pdf.toString("latin1");
  const streams: string[] = [];
  const re = /(\d+)\s+\d+\s+obj([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(latin))) {
    const body = m[2];
    const sm = body.match(/stream\r?\n([\s\S]*?)\r?\n?endstream/);
    if (!sm) continue;
    const raw = Buffer.from(sm[1], "latin1");
    const isFlate = /\/Filter\s*(\/FlateDecode|\[.*\/FlateDecode.*\])/.test(body.slice(0, sm.index || 0));
    let decoded = raw.toString("latin1");
    if (isFlate) { const inf = tryInflate(raw); if (inf != null) decoded = inf; }
    streams.push(decoded);
  }
  return streams;
}

function findPageContentRefs(latin: string): number[][] {
  const pages: number[][] = [];
  const objRe = /(\d+)\s+\d+\s+obj([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;
  while ((m = objRe.exec(latin))) {
    const body = m[2];
    if (!/\/Type\s*\/Page\b/.test(body) || /\/Type\s*\/Pages\b/.test(body)) continue;
    const contentsMatch = body.match(/\/Contents\s*(\[[^\]]*\]|(\d+)\s+\d+\s+R)/);
    if (!contentsMatch) { pages.push([]); continue; }
    const token = contentsMatch[1];
    const refs: number[] = [];
    const refRe = /(\d+)\s+\d+\s+R/g;
    let rm: RegExpExecArray | null;
    while ((rm = refRe.exec(token))) refs.push(Number(rm[1]));
    if (refs.length === 0) { const n = Number(contentsMatch[2]); if (Number.isFinite(n)) refs.push(n); }
    pages.push(refs);
  }
  return pages;
}

function normalizeText(text: string): string {
  return String(text || "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
}

export function isUsableDigitalPageText(text: string | null | undefined): boolean {
  const t = normalizeText(String(text || ""));
  if (!t) return false;
  let letters = 0; let digits = 0; let spaces = 0; let punct = 0; let controls = 0; let other = 0;
  for (const ch of t) {
    const code = ch.codePointAt(0) || 0;
    if (ch === "\n" || ch === "\r" || ch === "\t" || ch === "\f" || ch === " ") { spaces++; continue; }
    if (code === 0xfffd || code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) { controls++; continue; }
    if (/\p{L}/u.test(ch)) { letters++; continue; }
    if (/\p{N}/u.test(ch)) { digits++; continue; }
    if (/[\p{P}\p{S}]/u.test(ch)) { punct++; continue; }
    other++;
  }
  const meaningful = letters + digits;
  const nonSpace = Math.max(1, t.length - spaces);
  if (controls > 0) return false;
  if (meaningful < 3) return false;
  if ((meaningful / nonSpace) < 0.35) return false;
  if (other > meaningful * 2 && meaningful < 20) return false;
  return true;
}

export function extractDigitalPdfToMarkdown(fileId: string, buf: Buffer): ExtractionResult {
  const latin = buf.toString("latin1");
  const warnings: string[] = [];
  const pageRefs = findPageContentRefs(latin);
  const objStreams = extractObjectStreamsById(buf);
  let pages: ExtractedPage[] = [];

  if (pageRefs.length > 0) {
    pages = pageRefs.map((refs, idx) => {
      const pageNumber = idx + 1;
      const texts: string[] = [];
      for (const ref of refs) {
        const content = objStreams.get(ref);
        if (content) { const t = extractTextFromContentStream(content); if (t) texts.push(t); }
      }
      let text = normalizeText(texts.join("\n"));
      if (text && !isUsableDigitalPageText(text)) {
        warnings.push(`page_${pageNumber}_digital_text_rejected_binary_or_control`);
        text = "";
      }
      return { pageNumber, sourceRef: `file:${fileId}#page=${pageNumber}`, text, charCount: text.length };
    });
  }

  if (pages.length === 0 || pages.every(p => !p.text)) {
    const streams = extractAllStreams(buf);
    const texts = streams.map(extractTextFromContentStream).map(normalizeText).filter(isUsableDigitalPageText);
    if (texts.length > 0) {
      pages = texts.map((text, idx) => ({ pageNumber: idx + 1, sourceRef: `file:${fileId}#page=${idx + 1}`, text, charCount: text.length }));
      if (pageRefs.length === 0) warnings.push("page_boundaries_inferred_from_content_streams");
    }
  }

  if (pages.length === 0) return { markdown: "", pages: [], pageCount: 0, charCount: 0, warnings: Array.from(new Set([...warnings, "no_extractable_digital_text"])), extractor: "slice2-pdf-text-v1" };
  if (pageRefs.length > 0 && pages.some(p => !p.text)) warnings.push("some_pages_empty_or_non_text");

  const markdown = pages.map(p => {
    const header = `<!-- source: ${p.sourceRef} -->\n## Page ${p.pageNumber}`;
    const body = p.text || "_(No extractable digital text on this page.)_";
    return `${header}\n\n${body}`;
  }).join("\n\n");
  return { markdown, pages, pageCount: pages.length, charCount: markdown.length, warnings: Array.from(new Set(warnings)), extractor: "slice2-pdf-text-v1" };
}

function assertOcrConfigured() {
  if (!ocrConfig.url) { const e: any = new Error("paddleocr_vl_not_configured"); e.code = "paddleocr_vl_not_configured"; e.retryable = false; throw e; }
  if (!ocrConfig.serviceToken) { const e: any = new Error("paddleocr_vl_token_missing"); e.code = "paddleocr_vl_token_missing"; e.retryable = false; throw e; }
}

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }

async function pollOcrResult(args: { ocrSubmissionId: string; remoteJobId?: string; timeoutMs: number }): Promise<OcrResultResponse> {
  const started = Date.now();
  let delay = 1000;
  let remoteJobId = args.remoteJobId;
  while (Date.now() - started < args.timeoutMs) {
    const statusPayload = remoteJobId ? await getOcrJob(remoteJobId).catch(() => null) : await getOcrJobBySubmission(args.ocrSubmissionId).catch(() => null);
    const status = String(statusPayload?.job?.status || statusPayload?.status || "").toLowerCase();
    if (!remoteJobId && typeof statusPayload?.job?.jobId === "string") remoteJobId = statusPayload.job.jobId;
    if (status === "succeeded") {
      const id = remoteJobId || String(statusPayload?.job?.jobId || "");
      if (!id) throw new Error("ocr_missing_remote_job_id");
      const result = await getOcrJobResult(id);
      if (result.status !== "succeeded") {
        const e: any = new Error(result.error?.message || "ocr_remote_failed");
        e.code = result.error?.code || "ocr_remote_failed";
        e.retryable = !!result.error?.retryable;
        throw e;
      }
      const expected = computeOcrResultHash(result);
      if (result.ocrResultHash && result.ocrResultHash !== expected) {
        const e: any = new Error("ocr_result_hash_mismatch"); e.code = "ocr_result_hash_mismatch"; e.retryable = false; throw e;
      }
      return result;
    }
    if (status === "failed" || status === "cancelled" || status === "expired") {
      const e: any = new Error(`ocr_${status}`);
      e.code = `ocr_${status}`;
      e.retryable = status === "failed" ? !!statusPayload?.job?.error?.retryable : false;
      throw e;
    }
    await sleep(delay);
    delay = Math.min(5000, Math.round(delay * 1.5));
  }
  const e: any = new Error("ocr_timeout"); e.code = "ocr_timeout"; e.retryable = true; throw e;
}

async function runPaddleOcr(args: { fileId: string; userId: string; sourceHash: string; filename: string; mimeType: string; sizeBytes: number; pageRange: OcrPageRange; requestId?: string }): Promise<{ result: OcrResultResponse; submissionId: string; remoteJobId?: string }> {
  assertOcrConfigured();
  const options = defaultOcrOptions();
  const optionsHash = buildOptionsHash(options as any);
  const modelName = "PaddleOCR-VL";
  const modelVersion = process.env.PADDLEOCR_VL_MODEL_VERSION?.trim() || "1.5";
  const pipelineVersion = process.env.PADDLEOCR_VL_PIPELINE_VERSION?.trim() || "paddlex-vl-1.5-default";
  const pageRange = normalizePageRange(args.pageRange);
  const ocrSubmissionId = buildOcrSubmissionId({ sourceHash: args.sourceHash, modelName, modelVersion, pipelineVersion, optionsHash, pageRange });
  const { token, expiresAt } = mintOcrArtifactToken({ fileId: args.fileId, userId: args.userId, sourceHash: args.sourceHash, sizeBytes: args.sizeBytes, mimeType: args.mimeType, ocrSubmissionId });
  const artifactUrl = buildInternalOcrArtifactUrl(token);
  let remoteJobId: string | undefined;
  try {
    const submit = await submitOcrJob({ ocrSubmissionId, requestId: args.requestId || ocrSubmissionId, userId: args.userId, fileId: args.fileId, derivativeId: args.fileId, filename: args.filename, mimeType: args.mimeType, sizeBytes: args.sizeBytes, sha256: args.sourceHash, artifactUrl, artifactExpiresAt: expiresAt, pageRange, modelVersion, pipelineVersion, optionsHash, options: options as any });
    remoteJobId = String(submit?.job?.jobId || submit?.jobId || "") || undefined;
  } catch (err: any) {
    // idempotent retry: if already submitted, poll by submission id
    if (String(err?.code || "").includes("conflict") || String(err?.status || "") === "409") {
      const existing = await getOcrJobBySubmission(ocrSubmissionId).catch(() => null);
      remoteJobId = String(existing?.job?.jobId || "") || undefined;
    } else {
      throw err;
    }
  }
  const result = await pollOcrResult({ ocrSubmissionId, remoteJobId, timeoutMs: Math.max(30_000, ocrConfig.timeoutMs) });
  return { result, submissionId: ocrSubmissionId, remoteJobId: remoteJobId || result.remoteJobId };
}

function pageTextFromOcr(page: any): string {
  const md = typeof page?.markdown === "string" ? normalizeText(page.markdown) : "";
  if (md) return md;
  const txt = typeof page?.text === "string" ? normalizeText(page.text) : "";
  if (txt) return txt;
  const blocks = Array.isArray(page?.blocks) ? page.blocks : [];
  const parts = blocks.map((b: any) => normalizeText(String(b?.text || ""))).filter(Boolean);
  return parts.join("\n\n").trim();
}

function markdownFromOcrResult(fileId: string, result: OcrResultResponse, requestedPages?: number[] | null): { pages: ExtractedPage[]; warnings: string[] } {
  const pagesRaw = Array.isArray(result.pages) ? [...result.pages] : [];
  pagesRaw.sort((a: any, b: any) => Number(a?.pageNo || 0) - Number(b?.pageNo || 0));
  const warnings: string[] = [];
  if (pagesRaw.length === 0) warnings.push("ocr_empty_result");
  const seen = new Set<number>();
  const pages: ExtractedPage[] = [];
  for (const p of pagesRaw) {
    const pageNo = Number((p as any)?.pageNo);
    if (!Number.isInteger(pageNo) || pageNo <= 0) { warnings.push("ocr_invalid_page_number"); continue; }
    if (seen.has(pageNo)) { warnings.push(`ocr_duplicate_page_${pageNo}`); continue; }
    seen.add(pageNo);
    const text = pageTextFromOcr(p);
    if (!text) warnings.push(`ocr_no_text_page_${pageNo}`);
    pages.push({ pageNumber: pageNo, sourceRef: `file:${fileId}#page=${pageNo}`, text, charCount: text.length });
  }
  if (requestedPages && requestedPages.length) {
    for (const n of requestedPages) if (!seen.has(n)) warnings.push(`ocr_missing_requested_page_${n}`);
  }
  return { pages, warnings };
}

function mergeMarkdownPages(fileId: string, pageCount: number, pageTexts: Map<number, string>, warnings: string[], extractor: string, ocrMeta?: ExtractionResult["ocr"]): ExtractionResult {
  const pages: ExtractedPage[] = [];
  for (let pageNo = 1; pageNo <= pageCount; pageNo++) {
    const text = normalizeText(pageTexts.get(pageNo) || "");
    if (!text) warnings.push(`page_${pageNo}_no_text`);
    pages.push({ pageNumber: pageNo, sourceRef: `file:${fileId}#page=${pageNo}`, text, charCount: text.length });
  }
  const markdown = pages.map(p => `<!-- source: ${p.sourceRef} -->\n## Page ${p.pageNumber}\n\n${p.text || "_(No extractable text on this page.)_"}`).join("\n\n");
  const uniqueWarnings = Array.from(new Set(warnings));
  return { markdown, pages, pageCount: pages.length, charCount: markdown.length, warnings: uniqueWarnings, extractor, ocr: ocrMeta };
}

export async function extractImageWithPaddleOcr(args: { fileId: string; userId: string; sourceHash: string; filename: string; mimeType: string; sizeBytes: number; buffer: Buffer }): Promise<ExtractionResult> {
  const { result, submissionId, remoteJobId } = await runPaddleOcr({ fileId: args.fileId, userId: args.userId, sourceHash: args.sourceHash, filename: args.filename, mimeType: args.mimeType, sizeBytes: args.sizeBytes, pageRange: { mode: "all" } });
  const { pages, warnings } = markdownFromOcrResult(args.fileId, result, [1]);
  const finalPages = pages.length ? pages : [{ pageNumber: 1, sourceRef: `file:${args.fileId}#page=1`, text: "", charCount: 0 }];
  const markdown = finalPages.map(p => `<!-- source: ${p.sourceRef} -->\n## Page ${p.pageNumber}\n\n${p.text || "_(No text detected by OCR on this image.)_"}`).join("\n\n");
  return { markdown, pages: finalPages, pageCount: finalPages.length, charCount: markdown.length, warnings: Array.from(new Set([...(result.warnings || []), ...warnings])), extractor: "slice3-paddleocr-vl-image-v1", ocr: { submissionId, remoteJobId, resultHash: result.ocrResultHash, modelVersion: result.model?.version, pipelineVersion: result.model?.pipelineVersion } };
}

function usableDigital(text: string | null | undefined): boolean { return isUsableDigitalPageText(text); }

export function mergePdfOcrExtraction(args: { fileId: string; digitalPages?: ExtractedPage[]; totalPagesHint?: number; requestedRange?: OcrPageRange; result: OcrResultResponse; submissionId?: string; remoteJobId?: string }): ExtractionResult {
  const digital = args.digitalPages || [];
  const digitalByPage = new Map<number, string>();
  for (const p of digital) digitalByPage.set(p.pageNumber, normalizeText(p.text));
  const digitalHasText = digital.some(p => usableDigital(p.text));
  const requestedRange = normalizePageRange(args.requestedRange || { mode: "all" });
  const requestedPages = requestedRange.mode === "pages" ? requestedRange.pages : null;
  const { pages: ocrPages, warnings } = markdownFromOcrResult(args.fileId, args.result, requestedPages);
  const ocrByPage = new Map<number, string>();
  for (const p of ocrPages) ocrByPage.set(p.pageNumber, p.text);

  const totalPages = Math.max(args.totalPagesHint || 0, digital.length, ocrPages.length, requestedPages ? Math.max(0, ...requestedPages) : 0, 1);
  const merged = new Map<number, string>();
  const mergeWarnings: string[] = [...(args.result.warnings || []), ...warnings];
  for (let pageNo = 1; pageNo <= totalPages; pageNo++) {
    const digitalText = normalizeText(digitalByPage.get(pageNo) || "");
    const ocrText = normalizeText(ocrByPage.get(pageNo) || "");
    const digitalOk = usableDigital(digitalText);
    const ocrOk = usableDigital(ocrText);
    const requestedThisPage = !requestedPages || requestedPages.includes(pageNo);
    if (digitalOk && (!requestedThisPage || !ocrOk || digitalText.length >= ocrText.length)) {
      merged.set(pageNo, digitalText);
      if (ocrOk && requestedThisPage) mergeWarnings.push(`page_${pageNo}_digital_preferred`);
    } else if (ocrOk) {
      merged.set(pageNo, ocrText);
      if (digitalText && !digitalOk) mergeWarnings.push(`page_${pageNo}_ocr_preferred_over_invalid_digital`);
      else if (digitalText && digitalOk) mergeWarnings.push(`page_${pageNo}_ocr_preferred`);
    } else if (digitalOk) {
      merged.set(pageNo, digitalText);
    } else {
      merged.set(pageNo, "");
      if (requestedThisPage) mergeWarnings.push(`page_${pageNo}_no_text`);
    }
  }
  const extractor = digitalHasText ? "slice3-paddleocr-vl-pdf-mixed-v1" : "slice3-paddleocr-vl-pdf-v1";
  return mergeMarkdownPages(args.fileId, totalPages, merged, mergeWarnings, extractor, { submissionId: args.submissionId, remoteJobId: args.remoteJobId || args.result.remoteJobId, resultHash: args.result.ocrResultHash, modelVersion: args.result.model?.version, pipelineVersion: args.result.model?.pipelineVersion });
}

export async function extractPdfWithPaddleOcr(args: { fileId: string; userId: string; sourceHash: string; filename: string; mimeType: string; sizeBytes: number; buffer: Buffer; pageRange?: OcrPageRange; digitalPages?: ExtractedPage[]; totalPagesHint?: number }): Promise<ExtractionResult> {
  const requestedRange = normalizePageRange(args.pageRange || { mode: "all" });
  const { result, submissionId, remoteJobId } = await runPaddleOcr({ fileId: args.fileId, userId: args.userId, sourceHash: args.sourceHash, filename: args.filename, mimeType: args.mimeType, sizeBytes: args.sizeBytes, pageRange: requestedRange });
  return mergePdfOcrExtraction({ fileId: args.fileId, digitalPages: args.digitalPages, totalPagesHint: args.totalPagesHint, requestedRange, result, submissionId, remoteJobId });
}


function fenceForJson(value: string): string {
  const maxTicks = (value.match(/`+/g) || []).reduce((m, t) => Math.max(m, t.length), 0);
  const fence = "`".repeat(Math.max(3, maxTicks + 1));
  return `${fence}json\n${value}\n${fence}`;
}

export function extractTextToMarkdown(fileId: string, name: string, buf: Buffer): ExtractionResult {
  const text = buf.toString("utf8").replace(/\r\n?/g, "\n").trim();
  const ext = (name.split(".").pop() || "").toLowerCase();
  const isMarkdown = ext === "md" || ext === "markdown";
  const markdown = `<!-- source: file:${fileId}#section=1 -->\n## Document\n\n${text || "_(Empty text document.)_"}`;
  return { markdown, pages: [{ pageNumber: 1, sourceRef: `file:${fileId}#section=1`, text, charCount: text.length }], pageCount: 1, charCount: markdown.length, warnings: text ? [] : ["empty_text"], extractor: isMarkdown ? "slice2-markdown-normalize-v1" : "slice2-text-normalize-v1" };
}

function flattenJson(value: unknown, path: string, out: Array<{ path: string; value: string }>, depth = 0) {
  if (depth > 8) { out.push({ path, value: JSON.stringify(value) }); return; }
  if (Array.isArray(value)) {
    if (value.length === 0) { out.push({ path, value: "[]" }); return; }
    value.forEach((v, i) => flattenJson(v, `${path}[${i}]`, out, depth + 1));
    return;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) { out.push({ path, value: "{}" }); return; }
    for (const [k, v] of entries) flattenJson(v, path ? `${path}.${k}` : k, out, depth + 1);
    return;
  }
  out.push({ path, value: value === null ? "null" : String(value) });
}

export function extractJsonToMarkdown(fileId: string, buf: Buffer): ExtractionResult {
  const raw = buf.toString("utf8").replace(/^\uFEFF/, "").trim();
  if (!raw) {
    const markdown = `<!-- source: file:${fileId}#section=1 -->\n## JSON Document\n\n_(Empty JSON document.)_`;
    return { markdown, pages: [{ pageNumber: 1, sourceRef: `file:${fileId}#section=1`, text: "", charCount: 0 }], pageCount: 1, charCount: markdown.length, warnings: ["empty_json"], extractor: "slice2-json-markdown-v1" };
  }
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch (e: any) { const err = new Error(`invalid_json: ${e?.message || "parse_error"}`); (err as any).code = "invalid_json"; throw err; }
  const pretty = JSON.stringify(parsed, null, 2);
  const rows: Array<{ path: string; value: string }> = [];
  flattenJson(parsed, "$", rows);
  const tableLines = ["| Path | Value |", "|---|---|", ...rows.slice(0, 500).map(r => `| ${r.path.replace(/\|/g, "\\|")} | ${r.value.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`)];
  if (rows.length > 500) tableLines.push(`| ... | _(${rows.length - 500} more rows omitted from table; full JSON preserved below)_ |`);
  const markdown = [`<!-- source: file:${fileId}#section=1 -->`, "## JSON Document", "", "### Structure", "", ...tableLines, "", "### Source JSON", "", fenceForJson(pretty)].join("\n");
  return { markdown, pages: [{ pageNumber: 1, sourceRef: `file:${fileId}#section=1`, text: pretty, charCount: pretty.length }], pageCount: 1, charCount: markdown.length, warnings: rows.length > 500 ? ["json_table_truncated_full_json_preserved"] : [], extractor: "slice2-json-markdown-v1" };
}
