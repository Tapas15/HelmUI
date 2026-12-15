# B1/B2 — PaddleOCR-VL Integration + Worker OCR Processing (Docs Gate Only)

> Status: **DOCS PREPARED — NOT APPROVED FOR IMPLEMENTATION** (2026-12-14)
> Scope: B1/B2 only. C1–F remain planned and blocked until B1/B2 evidence/gates pass.
> Rules: Read `Docs/implement.md` first (locked). Do not start implementation before explicit user alignment/authorization for B1/B2 code changes. No code/schema/migration/route/test/runtime-config changes in this doc task.

## 0. Sources / constraints
- `Docs/implement.md` (locked rules/gates), `AGENTS.md`.
- Existing Slice 1/2: `apps/api/src/lib/document-detection.ts`, `document-processing.ts`, `document-extract.ts`, `file-storage.ts`, `jobs.ts`, `worker.ts`, `routes/files.ts`, migration `0022_document_processing_foundation.sql`.
- Accepted C0 (hierarchical vectorless design): no pgvector/embeddings/fixed-size chunking/new queue/new vector DB/search infra.
- Finalized B1 contract (section 4).

## 1. Scope (implementation ONLY after explicit go)
### B1 — Contract/service boundary
- Define/implement `helm-ocr-v1` OCR service contract (async-first; sync diagnostic only).
- Authenticated internal artifact transfer (HMAC-signed, short-lived, scoped).
- OCR-result idempotency separated from Markdown-render idempotency.
- Restart-safe reconciliation by `ocrSubmissionId` / `remoteJobId`.

### B2 — Helm integration (smallest complete slice)
- Route scanned PDF/image/mixed-PDF pages needing OCR through existing `document.process` job/worker.
- Add OCR client + contract validation + artifact endpoint + durable OCR submission record (additive).
- Persist OCR result artifact/metadata; render Markdown derivative from OCR result using separate parser/render idempotency.
- Keep digital PDF/TXT/MD/JSON on existing Slice 2 path (no OCR).
- Real OCR verification only when real OCR service/GPU endpoint is available; otherwise NOT VERIFIED.

## 2. Explicit exclusions
- No C1 indexing/FTS schema or retrieval APIs. No C2/C3 agent doc-search tools/hierarchical LLM navigation.
- No D trace schema beyond minimal persisted job/processing metadata required for B2 correctness. No E/F frontend cards/AEX/Playwright/perf benchmark work.
- No pgvector, embeddings, fixed-size chunking, Elasticsearch/other vector DB/search infra. No new queue/job engine, no second agent/workflow runtime. No Node-side OCR model inference.
- No changes to locked docs: `Docs/implement.md`, `Docs/Plan_Backend.md`.

## 3. Architecture / responsibilities
| Component | Responsibility |
|---|---|
| `routes/files.ts` | Existing upload/import; enqueue document processing (unchanged contract). |
| `document-detection.ts` | Detect digital/scanned/mixed/image/text/json; record routing decision/page coverage metadata. |
| `document-processing.ts` | State machine: Slice 2 digital path unchanged; OCR async submit/reconcile/poll/result-apply/render path. |
| `ocr-contract.ts` (new, B2) | `helm-ocr-v1` schemas/types/idempotency key/hash helpers. |
| `ocr-client.ts` (new, B2) | Authenticated HTTP client: submit/status/by-submission/result. |
| `ocr-artifacts.ts` (new, B2) | Mint/verify HMAC artifact tokens; scoped artifact metadata. |
| `routes/internal-ocr.ts` (new, B2) | Internal artifact download endpoint; strict token/scope/hash/size/mime validation. |
| `jobs.ts`/`worker.ts` | Reuse existing DB outbox, lease/heartbeat/reclaim; add OCR reconcile/poll handling in existing worker model. |
| OCR service (external Python/container) | PaddleOCR-VL inference; async jobs; structured page/block/table/bbox/confidence/source refs. |
| Postgres/file storage | Durable OCR submission/result metadata + original/derivative/result artifacts. |

## 4. OCR API contract (finalized `helm-ocr-v1`)
### Auth
- Helm->OCR: HTTPS + `Authorization: Bearer ${PADDLEOCR_VL_SERVICE_TOKEN}` + `X-Request-Id` + `Idempotency-Key=<ocrSubmissionId>`.
- OCR->Helm artifact pull: Bearer service token + `X-Helm-OCR-Artifact: <artifactToken>`.

### Endpoints
- `GET /health` -> service/model/pipeline/gpu status.
- `POST /v1/ocr/jobs` (async, preferred/default).
- `GET /v1/ocr/jobs/by-submission/{ocrSubmissionId}` (restart reconciliation).
- `GET /v1/ocr/jobs/{remoteJobId}` (status/progress).
- `GET /v1/ocr/jobs/{remoteJobId}/result` (final structured result).
- `POST /v1/ocr/parse-sync` diagnostic only; disabled by default (`PADDLEOCR_VL_ALLOW_SYNC=false`).

### Request (POST /v1/ocr/jobs) required fields
`contractVersion="helm-ocr-v1"`, `ocrSubmissionId`, `requestId`, `submittedAt`, `tenant{userId,scope}`, `source{kind="helm_signed_url",fileId,derivativeId,filename,mimeType,sizeBytes,sha256,artifactUrl,artifactExpiresAt,fetchMethod="GET"}`, `document{documentTypeHint,pageRange,languageHints[]}`, `processing{pipeline="PaddleOCR-VL",modelVersion,pipelineVersion,optionsHash,options{preserveLayout,extractTables,extractFigures,returnBboxes,returnMarkdown,returnBlocks,maxPages,timeoutSeconds}}`, `callback{mode:"none"}`.

### Response/result (minimum)
- Submit 202: `ocrSubmissionId, remoteJobId, requestId, status, acceptedAt, updatedAt, model{name,version,pipelineVersion}, links{self,result,bySubmission}`.
- Status 200: `ocrSubmissionId, remoteJobId, status(queued|running|succeeded|failed|cancelled|expired|not_found for by-submission), progress{pageCountTotal,pagesCompleted,pagesFailed,currentPage,percent}, warnings, error`.
- Result 200: `source{fileId,sha256,mimeType,sizeBytes}`, `model`, `metrics{durationMs,pageCount,pagesOcred,pagesSkipped}`, `ocrResultHash`, `pages[]` each with `pageNo,sourceRef,widthPx,heightPx,confidence,text,markdown,blocks[],tables?[],warnings[]`; blocks include `blockId,type,pageNo,readingOrder,sourceRef,bbox{x,y,w,h,unit:"ratio_0_1"},text,confidence,table?.{nRows,nCols,cells[]}`; table cells include `row,col,rowSpan,colSpan,text,confidence,bbox,sourceRef`.
- Error: `status=failed`, `error{code,message,retryable,details}` codes include `invalid_request|unauthorized|forbidden|not_found|conflict|rate_limited|timeout|artifact_fetch_failed|checksum_mismatch|unsupported_mime|page_limit_exceeded|ocr_failed|internal_error`.

## 5. Secure artifact transfer + HMAC validation
- Artifact URL is internal Helm endpoint, short-lived (default 15 min), single-scope.
- Token HMAC-SHA256 over canonical string: `v1|fileId|userId|sourceHash|sizeBytes|mimeType|ocrSubmissionId|expiresAt`.
- Secret: `HELM_OCR_ARTIFACT_SECRET` (server-only). Token includes expiry + non-secret metadata; signature required.
- Validation: signature constant-time compare, expiry, user/file ownership scope, submission/file binding, source hash+size+mime match, file exists.
- Deny missing/expired/invalid/mismatched token/hash/scope. No public permanent URL. No end-user creds forwarded.
- SSRF control: OCR service configured to fetch only approved Helm internal base URL; Helm validates Host/path/token.

## 6. Idempotency / reconciliation
### OCR-result idempotency (separate)
`ocrSubmissionId = "ocrsub_"+base32(sha256(canonical(sourceHash+modelName+modelVersion+pipelineVersion+optionsHash+pageRangeCanonical)))`.
- Same key => no second remote OCR submission; reconcile by submission.
- New key when source/config/model/pipeline/options/pageRange changes.

### Markdown-render idempotency (separate)
`markdownRenderKey = file:{fileId}:mdrender:{sourceHash}:{ocrResultHash}:{markdownParserVersion}:{markdownFormatVersion}`.
- Parser/format change re-renders from stored OCR result (no OCR rerun).
- OCR result change => new markdown render.

### Lifecycle states (persisted)
`ocr_pending_submit -> ocr_submitted -> ocr_remote_running -> ocr_remote_succeeded -> ocr_result_applied`; uncertainty/failure: `ocr_submit_unknown`, `ocr_remote_failed|ocr_remote_expired|ocr_remote_cancelled`.
- Persist before remote submit. On timeout/unknown: do not blind-resubmit; reconcile by submission ID.
- On restart: reclaim stale local job (existing lease), load durable OCR record, `GET by-submission`/`GET job`; submit once only if not found.
- Apply result only after `sourceHash`/model/options/`ocrResultHash` verified and result/derivative metadata persisted.

## 7. Routing
| Input | Route |
|---|---|
| Digital PDF | Existing Slice 2 digital extractor (no OCR) |
| Scanned PDF | OCR async path |
| Mixed PDF | Digital text for pages with usable text; OCR only pages needing OCR; record per-page routing/coverage; safe whole-doc OCR fallback only if page split unsafe |
| Image | OCR async path |
| TXT/MD/JSON | Existing Slice 2 extractor (no OCR) |
| DOCX/XLSX | Existing detection/unsupported-for-markdown behavior unless structured adapter already present; no OCR in B2 except not applicable |

## 8. Worker integration
- Reuse existing `document.process` kind/worker/leases/heartbeats/reclaim. No new queue.
- Add durable OCR submission record (additive DB table/migration in B2 implementation).
- Upload returns immediately; worker performs async submit/poll/reconcile/result-apply/render.
- Persist state before broadcasting/logging success. Store model/version/pipelineVersion, `ocrSubmissionId`/`remoteJobId`, `sourceHash`/`ocrResultHash`, page coverage, warnings/errors, duration.

## 9. Acceptance criteria (B2)
1. Digital PDF/TXT/MD/JSON bypass OCR; Slice 2 behavior unchanged.
2. Scanned PDF uses OCR async path and produces persisted Markdown derivative with page source refs.
3. Image uses OCR async path.
4. Mixed PDF records per-page routing/coverage; no OCR for usable digital pages.
5. Original bytes unchanged.
6. Unchanged source+OCR config does not create duplicate remote OCR submission.
7. Markdown parser/format change reuses stored OCR result (no new OCR).
8. Unknown-submit/restart reconciles by submission ID; no blind duplicate submit.
9. Invalid/expired/mismatched artifact token rejected.
10. Failures/timeouts/uncertain states persisted with safe error codes; no fake success.
11. Real OCR execution marked PASS only with real OCR service evidence; otherwise NOT VERIFIED.

## 10. Test plan / required evidence (execution phase)
- Static: `pnpm --filter @helm/api typecheck`, `pnpm --filter @helm/api build` (and web if touched).
- Contract/unit: schema validation, HMAC mint/verify/expiry/tamper, idempotency key vectors, routing decisions, parser-vs-OCR idempotency split.
- Integration (local/mock OCR service): submit/status/result/reconcile, unknown-submit timeout, restart reclaim, invalid artifact token, checksum mismatch, mixed-page routing metadata.
- Real OCR (only when service available): scanned PDF/image end-to-end, result/markdown persisted, source refs, page coverage.
- Regression: Step 10 smoke; Slice 2 extractor smoke; existing docproc smoke.

## 11. Deployment / env / GPU dependency
- OCR service runs separately (Python/container) with PaddleOCR-VL 1.8 pipeline; GPU recommended. User MX250 2GB is not assumed sufficient.
- Helm env (names provisional, finalize in B2): `PADDLEOCR_VL_ENABLED`, `PADDLEOCR_VL_URL`, `PADDLEOCR_VL_SERVICE_TOKEN`, `HELM_OCR_ARTIFACT_SECRET`, `PADDLEOCR_VL_TIMEOUT_MS`, `PADDLEOCR_VL_MAX_PAGES`, `PADDLEOCR_VL_MAX_CONCURRENCY`, `PADDLEOCR_VL_ALLOW_SYNC=false`, `PADDLEOCR_VL_ARTIFACT_TTL_MS`.
- Secrets in env/secret manager only; never committed.

## 12. Conflicts / missing decisions
- No locked-rule conflicts found. Work remains additive and preserves Slice 1/2.
- Missing decisions before B2 runtime PASS: real OCR endpoint/GPU availability, final OCR service deployment target, secret provisioning, whether internal artifact endpoint is exposed only on private network, and final DB table name/fields for OCR submission records.
- Repo gate requires explicit user implementation authorization after this docs prep.

## 13. Files expected to change in B2 (implementation only)
`apps/api/src/config/env.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/db/migrations/0023_*ocr*.sql`, `apps/api/src/db/migrations/meta/_journal.json`, `apps/api/src/lib/document-detection.ts`, `apps/api/src/lib/document-processing.ts`, `apps/api/src/lib/ocr-contract.ts` (new), `apps/api/src/lib/ocr-client.ts` (new), `apps/api/src/lib/ocr-artifacts.ts` (new), `apps/api/src/routes/internal-ocr.ts` (new), `apps/api/src/routes/index.ts`/app mount, `apps/api/src/lib/worker.ts`, `apps/api/src/lib/file-storage.ts` (reuse/stream helper if needed), `payload_api/docproc/*` (only when authorized), and this/steps/test/approve docs for evidence updates.
