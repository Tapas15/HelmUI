import path from "node:path";

export type DocumentType = "pdf" | "docx" | "xlsx" | "image" | "text" | "markdown" | "json" | "unsupported";
export type DocumentClassification =
  | "digital_pdf"
  | "scanned_pdf"
  | "mixed_pdf"
  | "docx"
  | "spreadsheet"
  | "image"
  | "text"
  | "markdown"
  | "json"
  | "unsupported";

export type DocumentDetection = {
  documentType: DocumentType;
  classification: DocumentClassification;
  confidence: "high" | "medium" | "low";
  reasons: string[];
  signature: string | null;
  extension: string;
  normalizedMimeType: string;
};

function extOf(name: string): string {
  return path.extname(String(name || "")).toLowerCase();
}

function normalizeMime(mimeType: string | null | undefined): string {
  return String(mimeType || "application/octet-stream").trim().toLowerCase() || "application/octet-stream";
}

function startsWithAscii(buf: Buffer, ascii: string): boolean {
  return buf.length >= ascii.length && buf.subarray(0, ascii.length).toString("latin1") === ascii;
}

function printableRatio(buf: Buffer, max = 4096): number {
  const n = Math.min(buf.length, max);
  if (n <= 0) return 0;
  let printable = 0;
  for (let i = 0; i < n; i++) {
    const b = buf[i];
    if (b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126)) printable++;
  }
  return printable / n;
}

function isZip(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07) && (buf[3] === 0x04 || buf[3] === 0x06 || buf[3] === 0x08);
}
function isPdf(buf: Buffer): boolean { return startsWithAscii(buf, "%PDF-"); }
function isPng(buf: Buffer): boolean { return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a; }
function isJpeg(buf: Buffer): boolean { return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff; }
function isWebp(buf: Buffer): boolean { return buf.length >= 12 && startsWithAscii(buf, "RIFF") && buf.subarray(8, 12).toString("latin1") === "WEBP"; }
function isGif(buf: Buffer): boolean { return startsWithAscii(buf, "GIF87a") || startsWithAscii(buf, "GIF89a"); }
function isBmp(buf: Buffer): boolean { return startsWithAscii(buf, "BM"); }
function isTiff(buf: Buffer): boolean { return startsWithAscii(buf, "II*\0") || startsWithAscii(buf, "MM\0*"); }

function detectImage(buf: Buffer, ext: string, mime: string): boolean {
  if (isPng(buf) || isJpeg(buf) || isWebp(buf) || isGif(buf) || isBmp(buf) || isTiff(buf)) return true;
  if ([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff"].includes(ext)) return mime.startsWith("image/") || mime === "application/octet-stream";
  return mime.startsWith("image/");
}

function sniffPdfTextScore(buf: Buffer): { score: number; encrypted: boolean; hasPages: boolean } {
  const sample = buf.subarray(0, Math.min(buf.length, 2 * 1024 * 1024)).toString("latin1");
  const hasPages = /\/Type\s*\/Page\b/.test(sample);
  const encrypted = /\/Encrypt\b/.test(sample);
  let score = 0;
  for (const token of ["/Font", "ToUnicode", " BT", " ET", " Tj", " TJ", " Tm", " Td", "/Contents", "/Text"]) {
    if (sample.includes(token)) score += 2;
  }
  const textMatches = sample.match(/\(([^()\\]{2,})\)\s*(Tj|'|")/g) || [];
  let chars = 0;
  for (const m of textMatches.slice(0, 200)) chars += m.length;
  if (chars > 40) score += 4;
  if (chars > 200) score += 4;
  if (chars > 1000) score += 4;
  if (/\b(Helvetica|Arial|Times|Calibri|Courier|CIDFont)\b/.test(sample)) score += 2;
  return { score, encrypted, hasPages };
}

function classifyPdf(buf: Buffer): { classification: DocumentClassification; confidence: "high" | "medium" | "low"; reasons: string[]; encrypted: boolean } {
  const { score, encrypted, hasPages } = sniffPdfTextScore(buf);
  const sample = buf.subarray(0, Math.min(buf.length, 2 * 1024 * 1024)).toString("latin1");
  const hasImages = /\/Subtype\s*\/Image\b/.test(sample) || /\/XObject\b/.test(sample);
  const reasons = ["pdf_signature", "pdf_text_score=" + score, "pdf_has_pages=" + hasPages, "pdf_encrypted=" + encrypted, "pdf_has_images=" + hasImages];
  if (encrypted) return { classification: "digital_pdf", confidence: "medium", reasons: [...reasons, "pdf_encrypted"], encrypted };
  if (score >= 10 && hasImages && score < 24) return { classification: "mixed_pdf", confidence: "low", reasons: [...reasons, "pdf_text_and_image_signals"], encrypted };
  if (score >= 10) return { classification: "digital_pdf", confidence: score >= 16 ? "high" : "medium", reasons, encrypted };
  if (score >= 5 && hasImages) return { classification: "mixed_pdf", confidence: "low", reasons: [...reasons, "pdf_mid_text_and_image_signals"], encrypted };
  return { classification: "scanned_pdf", confidence: score <= 4 ? "medium" : "low", reasons: [...reasons, "pdf_low_text_signal"], encrypted };
}

function looksLikeJson(name: string, mime: string): boolean {
  const ext = extOf(name);
  return ext === ".json" || mime === "application/json" || mime.endsWith("+json");
}
function looksLikeMarkdown(name: string, mime: string): boolean {
  const ext = extOf(name);
  return ext === ".md" || ext === ".markdown" || mime === "text/markdown";
}
function looksLikeText(name: string, mime: string): boolean {
  const ext = extOf(name);
  if ([".txt", ".csv", ".log", ".yaml", ".yml", ".xml", ".html", ".htm"].includes(ext)) return true;
  if (mime.startsWith("text/")) return true;
  return false;
}

export function detectDocument(input: { name: string; mimeType?: string | null; buffer: Buffer }): DocumentDetection {
  const name = String(input.name || "");
  const ext = extOf(name);
  const mime = normalizeMime(input.mimeType);
  const buf = input.buffer || Buffer.alloc(0);

  if (isPdf(buf) || ext === ".pdf" || mime === "application/pdf") {
    const pdf = classifyPdf(buf);
    return { documentType: "pdf", classification: pdf.classification, confidence: isPdf(buf) ? pdf.confidence : "medium", reasons: [...pdf.reasons, ...(isPdf(buf) ? [] : ["pdf_name_or_mime"])], signature: isPdf(buf) ? "%PDF-" : null, extension: ext, normalizedMimeType: mime };
  }

  if (isZip(buf)) {
    const sample = buf.subarray(0, Math.min(buf.length, 512 * 1024)).toString("latin1");
    const docxMime = mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const xlsxMime = mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const looksDocx = docxMime || ext === ".docx" || sample.includes("word/") || sample.includes("[Content_Types].xml") && sample.includes("word/");
    const looksXlsx = xlsxMime || ext === ".xlsx" || sample.includes("xl/") || sample.includes("[Content_Types].xml") && sample.includes("xl/");
    if (looksXlsx && !looksDocx) return { documentType: "xlsx", classification: "spreadsheet", confidence: (xlsxMime || ext === ".xlsx") && isZip(buf) ? "high" : "medium", reasons: ["zip_signature", "xlsx_marker"], signature: "PK", extension: ext, normalizedMimeType: mime };
    if (looksDocx) return { documentType: "docx", classification: "docx", confidence: (docxMime || ext === ".docx") && isZip(buf) ? "high" : "medium", reasons: ["zip_signature", "docx_marker"], signature: "PK", extension: ext, normalizedMimeType: mime };
    return { documentType: "unsupported", classification: "unsupported", confidence: "medium", reasons: ["zip_signature", "unsupported_zip_container"], signature: "PK", extension: ext, normalizedMimeType: mime };
  }

  if (detectImage(buf, ext, mime)) {
    return { documentType: "image", classification: "image", confidence: isPng(buf) || isJpeg(buf) || isWebp(buf) || isGif(buf) || isBmp(buf) || isTiff(buf) ? "high" : "medium", reasons: ["image_signature_or_mime"], signature: isPng(buf) ? "PNG" : isJpeg(buf) ? "JPEG" : isWebp(buf) ? "WEBP" : isGif(buf) ? "GIF" : isBmp(buf) ? "BMP" : isTiff(buf) ? "TIFF" : null, extension: ext, normalizedMimeType: mime };
  }

  if (looksLikeJson(name, mime)) {
    const text = buf.subarray(0, Math.min(buf.length, 8192)).toString("utf8").trim();
    const looksJson = text.startsWith("{") || text.startsWith("[");
    return { documentType: "json", classification: "json", confidence: looksJson ? "high" : "medium", reasons: [looksJson ? "json_content" : "json_name_or_mime"], signature: null, extension: ext, normalizedMimeType: mime };
  }
  if (looksLikeMarkdown(name, mime)) return { documentType: "markdown", classification: "markdown", confidence: "high", reasons: ["markdown_name_or_mime"], signature: null, extension: ext, normalizedMimeType: mime };
  if (looksLikeText(name, mime)) return { documentType: "text", classification: "text", confidence: mime.startsWith("text/") || !!ext ? "high" : "medium", reasons: ["text_name_or_mime"], signature: null, extension: ext, normalizedMimeType: mime };

  const ratio = printableRatio(buf);
  if (ratio > 0.95 && buf.length > 0) return { documentType: "text", classification: "text", confidence: "low", reasons: ["printable_text_fallback"], signature: null, extension: ext, normalizedMimeType: mime };

  return { documentType: "unsupported", classification: "unsupported", confidence: "high", reasons: ["unrecognized_signature"], signature: null, extension: ext, normalizedMimeType: mime };
}

export function detectionSummary(d: DocumentDetection) {
  return { documentType: d.documentType, classification: d.classification, confidence: d.confidence, reasons: d.reasons, signature: d.signature, extension: d.extension, normalizedMimeType: d.normalizedMimeType };
}
