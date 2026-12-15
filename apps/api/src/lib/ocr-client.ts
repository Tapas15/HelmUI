import { ocrConfig } from "../config/env.js";
import { OCR_CONTRACT_VERSION, type OcrPageRange, type OcrResultResponse, validateOcrResultShape } from "./ocr-contract.js";

type SubmitArgs = {
  ocrSubmissionId: string;
  requestId: string;
  userId: string;
  fileId: string;
  derivativeId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  artifactUrl: string;
  artifactExpiresAt: string;
  pageRange: OcrPageRange;
  modelVersion: string;
  pipelineVersion: string;
  optionsHash: string;
  options: Record<string, unknown>;
};

function headers(idempotencyKey: string): Record<string, string> {
  return {
    "content-type": "application/json",
    "authorization": `Bearer ${ocrConfig.serviceToken}`,
    "x-request-id": idempotencyKey,
    "idempotency-key": idempotencyKey,
  };
}

async function parseJson(res: Response): Promise<any> {
  const t = await res.text();
  try { return JSON.parse(t); } catch { return { _raw: t }; }
}

async function call(path: string, init: RequestInit): Promise<any> {
  if (!ocrConfig.url) throw new Error("ocr_service_not_configured");
  const res = await fetch(`${ocrConfig.url}${path}`, { ...init, signal: AbortSignal.timeout(ocrConfig.timeoutMs) });
  const json = await parseJson(res);
  if (!res.ok) {
    const err: any = new Error(json?.error?.message || json?.message || `ocr_http_${res.status}`);
    err.code = json?.error?.code || `ocr_http_${res.status}`;
    err.retryable = json?.error?.retryable ?? (res.status >= 500 || res.status === 429);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

export async function submitOcrJob(args: SubmitArgs) {
  return await call("/v1/ocr/jobs", {
    method: "POST",
    headers: headers(args.ocrSubmissionId),
    body: JSON.stringify({
      contractVersion: OCR_CONTRACT_VERSION,
      ocrSubmissionId: args.ocrSubmissionId,
      requestId: args.requestId,
      submittedAt: new Date().toISOString(),
      tenant: { userId: args.userId, scope: "owner" },
      source: {
        kind: "helm_signed_url",
        fileId: args.fileId,
        derivativeId: args.derivativeId,
        filename: args.filename,
        mimeType: args.mimeType,
        sizeBytes: args.sizeBytes,
        sha256: args.sha256,
        artifactUrl: args.artifactUrl,
        artifactExpiresAt: args.artifactExpiresAt,
        fetchMethod: "GET",
      },
      document: { documentTypeHint: args.mimeType === "application/pdf" ? "pdf_scanned" : "image", pageRange: args.pageRange, languageHints: ["en"] },
      processing: { pipeline: "PaddleOCR-VL", modelVersion: args.modelVersion, pipelineVersion: args.pipelineVersion, optionsHash: args.optionsHash, options: args.options },
      callback: { mode: "none" },
    }),
  });
}

export async function getOcrJobBySubmission(ocrSubmissionId: string) {
  return await call(`/v1/ocr/jobs/by-submission/${encodeURIComponent(ocrSubmissionId)}`, { method: "GET", headers: { authorization: `Bearer ${ocrConfig.serviceToken}` } });
}
export async function getOcrJob(remoteJobId: string) {
  return await call(`/v1/ocr/jobs/${encodeURIComponent(remoteJobId)}`, { method: "GET", headers: { authorization: `Bearer ${ocrConfig.serviceToken}` } });
}
export async function getOcrJobResult(remoteJobId: string): Promise<OcrResultResponse> {
  const json = await call(`/v1/ocr/jobs/${encodeURIComponent(remoteJobId)}/result`, { method: "GET", headers: { authorization: `Bearer ${ocrConfig.serviceToken}` } });
  if (!validateOcrResultShape(json)) throw new Error("invalid_ocr_result_shape");
  return json as OcrResultResponse;
}
