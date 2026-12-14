import { inflateSync } from "node:zlib";

export type ExtractedPage = { pageNumber: number; sourceRef: string; text: string; charCount: number };
export type ExtractionResult = { markdown: string; pages: ExtractedPage[]; pageCount: number; charCount: number; warnings: string[]; extractor: string };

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
    // likely UTF-16BE without BOM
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
      const text = texts.join("\n").trim();
      return { pageNumber, sourceRef: `file:${fileId}#page=${pageNumber}`, text, charCount: text.length };
    });
  }

  if (pages.length === 0 || pages.every(p => !p.text)) {
    const streams = extractAllStreams(buf);
    const texts = streams.map(extractTextFromContentStream).filter(Boolean);
    if (texts.length > 0) {
      pages = texts.map((text, idx) => ({ pageNumber: idx + 1, sourceRef: `file:${fileId}#page=${idx + 1}`, text, charCount: text.length }));
      if (pageRefs.length === 0) warnings.push("page_boundaries_inferred_from_content_streams");
    }
  }

  if (pages.length === 0) return { markdown: "", pages: [], pageCount: 0, charCount: 0, warnings: ["no_extractable_digital_text"], extractor: "slice2-pdf-text-v1" };
  if (pageRefs.length > 0 && pages.some(p => !p.text)) warnings.push("some_pages_empty_or_non_text");

  const markdown = pages.map(p => {
    const header = `<!-- source: ${p.sourceRef} -->\n## Page ${p.pageNumber}`;
    const body = p.text || "_(No extractable digital text on this page.)_";
    return `${header}\n\n${body}`;
  }).join("\n\n");
  return { markdown, pages, pageCount: pages.length, charCount: markdown.length, warnings, extractor: "slice2-pdf-text-v1" };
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
