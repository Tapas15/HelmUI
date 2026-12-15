import { createHash } from "node:crypto";

export const OCR_CONTRACT_VERSION = "helm-ocr-v1";
export type OcrRemoteStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled" | "expired" | "not_found";
export type OcrLocalStatus =
  | "ocr_pending_submit"
  | "ocr_submitted"
  | "ocr_submit_unknown"
  | "ocr_remote_running"
  | "ocr_remote_succeeded"
  | "ocr_remote_failed"
  | "ocr_remote_expired"
  | "ocr_remote_cancelled"
  | "ocr_result_applied";

export type OcrPageRange = { mode: "all" } | { mode: "pages"; pages: number[] };

export type OcrResultPageBlock = {
  blockId: string;
  type: "heading" | "text" | "table" | "figure" | "list" | "header" | "footer" | "caption" | "unknown";
  pageNo: number;
  readingOrder: number;
  sourceRef: string;
  bbox?: { x: number; y: number; w: number; h: number; unit: "ratio_0_1" };
  text: string;
  confidence?: number;
  table?: { nRows: number; nCols: number; cells: Array<{ row: number; col: number; rowSpan?: number; colSpan?: number; text: string; confidence?: number; bbox?: { x: number; y: number; w: number; h: number; unit: "ratio_0_1" }; sourceRef?: string }> };
  metadata?: Record<string, unknown>;
};

export type OcrResultPage = {
  pageNo: number;
  sourceRef: string;
  widthPx?: number;
  heightPx?: number;
  confidence?: number;
  text: string;
  markdown?: string;
  blocks?: OcrResultPageBlock[];
  tables?: unknown[];
  warnings?: string[];
};

export type OcrResultResponse = {
  contractVersion: string;
  ocrSubmissionId: string;
  remoteJobId: string;
  status: "succeeded" | "failed";
  source: { fileId: string; sha256: string; mimeType: string; sizeBytes: number };
  model: { name: string; version: string; pipelineVersion: string; runtime?: string };
  metrics?: { durationMs?: number; pageCount?: number; pagesOcred?: number; pagesSkipped?: number };
  ocrResultHash: string;
  pages: OcrResultPage[];
  warnings?: string[];
  error?: { code: string; message: string; retryable?: boolean; details?: unknown } | null;
};

export function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) out[k] = canonicalize((value as any)[k]);
    return out;
  }
  return value;
}
export function canonicalJsonHash(value: unknown): string { return createHash("sha256").update(JSON.stringify(canonicalize(value))).digest("hex"); }
export function sha256Hex(buf: Buffer | string): string { return createHash("sha256").update(buf).digest("hex"); }
export function normalizePageRange(range?: OcrPageRange | null): OcrPageRange {
  if (!range || range.mode === "all") return { mode: "all" };
  const pages = Array.from(new Set((range.pages || []).filter((n) => Number.isInteger(n) && n > 0))).sort((a,b)=>a-b);
  return pages.length ? { mode: "pages", pages } : { mode: "all" };
}
export function defaultOcrOptions() { return { preserveLayout: true, extractTables: true, extractFigures: true, returnBboxes: true, returnMarkdown: true, returnBlocks: true, maxPages: 500, timeoutSeconds: 900 }; }
export function buildOptionsHash(opts: Record<string, unknown>) { return canonicalJsonHash(opts); }
export function buildOcrSubmissionId(args: { sourceHash: string; modelName: string; modelVersion: string; pipelineVersion: string; optionsHash: string; pageRange: OcrPageRange }) {
  const key = canonicalJsonHash({ sourceHash: args.sourceHash, modelName: args.modelName, modelVersion: args.modelVersion, pipelineVersion: args.pipelineVersion, optionsHash: args.optionsHash, pageRange: normalizePageRange(args.pageRange) });
  return `ocrsub_${key.slice(0, 48)}`;
}
export function buildMarkdownRenderKey(args: { fileId: string; sourceHash: string; ocrResultHash: string; markdownParserVersion: string; markdownFormatVersion: string }) {
  return `file:${args.fileId}:mdrender:${args.sourceHash}:${args.ocrResultHash}:${args.markdownParserVersion}:${args.markdownFormatVersion}`;
}
export function computeOcrResultHash(result: OcrResultResponse): string {
  const copy: any = { ...result }; delete copy.ocrResultHash; delete copy.metrics; delete copy.warnings; delete copy.error;
  return canonicalJsonHash({ contractVersion: copy.contractVersion, ocrSubmissionId: copy.ocrSubmissionId, remoteJobId: copy.remoteJobId, status: copy.status, source: copy.source, model: { name: copy.model?.name, version: copy.model?.version, pipelineVersion: copy.model?.pipelineVersion }, pages: copy.pages });
}
export function validateOcrResultShape(v: any): v is OcrResultResponse { return !!v && typeof v === "object" && typeof v.ocrSubmissionId === "string" && typeof v.remoteJobId === "string" && Array.isArray(v.pages) && typeof v.source?.sha256 === "string"; }
