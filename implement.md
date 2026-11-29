# Helm Backend Implementation Reference

> **Assistant rule:** On every new session, read `implement.md`, `book-apr.md`, `steps.md`, and `test.md` first. Then report: "I remember everything" and summarize current step/status from these files. Always update `implement.md` and `book-apr.md` when work changes. Mark items ✅ only when completed and verified.
> **Session-start command:** When user says "read implement.md", read `implement.md`, `book-apr.md`, `test.md`, and `Plan_Backend.md`; follow session-start rule: report "I remember everything", summarize current backend status, and tell the next step from `Plan_Backend.md` to execute, referencing `steps.md` for step-wise implementation details, `test.md` for verification checks, and `implement.md` for what is finished.
> **Git rule:** Never commit or push unless the user explicitly asks. Always ask before making any commit or push.
> **Plan source:** `Plan_Backend.md` (repo root) is the original backend implementation plan/order of execution. **Never change anything inside `Plan_Backend.md` unless the user explicitly says ok.** `implement.md` tracks progress/status/memory; `book-apr.md` tracks API-level status/verification; `steps.md` contains step-wise implementation details; `test.md` contains test/checklist cases for implemented work.

## What the assistant must remember
- **Document roles:** `Plan_Backend.md` = original plan (read-only unless user explicitly approves changes). `steps.md` = detailed step-wise implementation guide (how to build; no test-case duplication). `test.md` = verification/test authority (immediate workflow + test cases; no feature implementation details). `implement.md` = single source of truth for rules, memory, status, finished/achieved work. `book-apr.md` = API-level verification/evidence log only (no duplicated rules/status checklists). `appprove.md` = physical/manual app verification record for the user (what was tested by assistant, what user should physically verify/sign off). `working_api.md` = stepwise API reference: implemented/working/verified APIs by step, including upcoming planned APIs and sign-off status. `payload_api/` = stepwise Python API payload/smoke scripts for sign-off verification (`step0`..`step12`); scripts must be updated as APIs are implemented. `doces-apis-.md` = stepwise API documentation: for each API include purpose, used-in (frontend/backend or not used yet), payload test, request/response JSON sample, and pass/fail/sign-off status.
- **Execution rule:** Before jumping into code changes for any step, write/finalize the detailed steps to be followed in `steps.md` first; then implement against those steps. After completing each step execution and testing/verification, mark completed checkboxes/items in `steps.md` (use `[x]` for done/verified, keep `[ ]` for pending), and update `implement.md`, `book-apr.md`, `test.md`, `appprove.md`, `working_api.md`, `payload_api/stepX/` scripts, and `doces-apis-.md` before moving on. `working_api.md` must list each step's APIs and mark implemented/working/verified status; `doces-apis-.md` must document each API with purpose, used-in location (frontend/backend/not used yet), payload test reference, request/response JSON sample, and pass/fail/sign-off status. A step's APIs are signed off only after your explicit physical sign-off and passing payload script/evidence, then `working_api.md` and `doces-apis-.md` are updated to show signed-off/actually working APIs. If unable to complete a task, record current state, blocker, and next step in `implement.md` so progress is resumable. **Step 1 sign-off rule:** mark Step 1 complete in `implement.md`/trackers only after you (the user) verify it and explicitly confirm sign-off.
- **Current execution status:** Step 0 completed/verified. Step 1 completed and physically signed off by user on 2026-11-29. Step 2 (Chat / AI) is the next execution step. Steps 3-12 planned. `payload_api/` step folders and Step 0/1 scripts created; Step 2-12 placeholders exist.
- **Sign-off flow:** `payload_api/stepX` scripts + automated checks + `test.md` evidence + `appprove.md` physical verification -> your explicit sign-off -> mark `working_api.md` signed off for that step -> mark step complete in `implement.md`/`steps.md`.
- **Test tracking:** `test.md` contains S0-S12 verification cases; update test statuses/evidence as work is implemented and verified. `appprove.md` tracks assistant-executed checks and user physical sign-off.
- **Safety/process:** Never commit/push without explicit user request; ask before commit/push. No overlapping work - check plan/steps/trackers before implementing; record dependencies vs duplicates. Mark ✅ only when completed and verified.

## Product/Deployment Context (remember always)
- **Product direction:** Cross-platform app (web, desktop/Tauri, mobile/Capacitor) with cloud-deployed backend.
- **Business model:** User's business decision; codebase may be open-source or closed-source later. Keep architecture flexible and avoid hard-coding distribution assumptions.
- **Workflows:** Support user/business workflows as first-class product capability (tasks, approvals, automations, integrations, auditability).
- **Design implication:** Backend APIs must stay portable, secure, multi-device ready, and deployable to cloud environments.

## Status Legend
- ✅ Completed and verified
- ❌ Not completed / not started
- [~] In progress

---

## ✅ Step 0 - Backend Installation and Setup

**Goal achieved:** Backend skeleton runs, legacy endpoints preserved, baseline conventions added.

### Completed checklist
- ✅ Split `apps/api/src/index.ts` into modular skeleton: `app.ts`, `server.ts` role kept in `index.ts`, `config/env.ts`, `lib/logger.ts`, `middleware/*`, `routes/*`, `types/express.d.ts`.
- ✅ Added Zod env validation (`NODE_ENV`, `PORT`, `CORS_ORIGIN`, `OPENAI_*`, `SESSION_SECRET`, `DATABASE_URL`, `REDIS_URL`).
- ✅ Added request/correlation ID middleware; response includes `x-request-id`.
- ✅ Added standard error envelope `{ error: { code, message, retryable, details? } }`, Zod validation helper, 404 handler, async-safe error handler.
- ✅ Added Pino structured logging with redaction for auth/cookies/secrets/tokens.
- ✅ Added auth scaffold: `requireAuth`/`optionalAuth`, local dev user (`usr_local_dev`) for Step 0 only.
- ✅ Preserved legacy endpoints: `GET /health`, `GET /api/chat`, `POST /api/chat`, `/api/copilotkit`.
- ✅ Added new baseline endpoints: `GET /v1/health`, `GET /v1/ready`, `GET /v1/me`, `PATCH /v1/me/preferences` (scaffold).
- ✅ Updated `apps/api/.env.example`; created local `apps/api/.env` when missing (gitignored).
- ✅ Added deps: `zod`, `pino`, `pino-http`, `pino-pretty`.

### Verification
- ✅ `pnpm --filter @helm/api typecheck` - pass
- ✅ `pnpm --filter @helm/api build` - pass
- ✅ Smoke test: `/health`, `/api/chat`, `/v1/ready`, `/v1/me` returned expected JSON

### Notes / follow-ups
- `/v1/ready` now performs real DB check when `DATABASE_URL` configured (Step 1). Redis still config-reported.
- Auth is DB-backed session scaffold for local dev; replace with real session/OIDC before production.
- DB/migrations for Step 1 shell entities added; broader persistence/idempotency/audit still pending for later steps.
- Detailed API/status log maintained in `book-apr.md`.

---

## ✅ Step 1 - App Shell / Navigation / Identity (Plan_Backend.md §1)

- **Completed:** Backend routes, DB schema/migrations, dev session auth, owner-scope filtering, and frontend `store.tsx` shell wiring implemented and verified. User physically signed off on 2026-11-29.
- **Verified 2026-11-29:** DB migrations applied; `/v1/ready` DB ok; dev session + `/v1/me`; preferences persisted; agent identity persisted; workspace summary; threads list/create/rename/archive; notifications list/read/read-all; logout invalidation; cross-user owner-scope negative; 401/404 envelopes. `pnpm --filter @helm/api typecheck/build` and `pnpm --filter @helm/web typecheck` pass. Physical UI sign-off recorded in `appprove.md`.
- ✅ `GET /v1/me` real user/profile from DB/session
- ✅ `GET/PATCH /v1/agent/identity` persisted identity
- ✅ `GET/PATCH /v1/me/preferences` persisted preferences/theme sync
- ✅ `GET /v1/workspace/summary` counts/badges/active task
- ✅ Threads: `GET/POST /v1/threads`, `PATCH /v1/threads/:id`, `POST /v1/threads/:id/archive`
- ✅ Notifications: `GET /v1/notifications`, `PATCH /v1/notifications/:id/read`, `POST /v1/notifications/read-all`
- ✅ Frontend `store.tsx` wired to backend for shell data

## ❌ Step 2 - Chat / AI (plan_backend.md §2)
- ❌ Persisted thread messages + chat runs/streaming
- ❌ `POST /v1/chat/:runId/cancel`
- ❌ Card hydration endpoints
- ❌ Choice selection endpoint
- ❌ Attachments upload/attach
- ❌ Computer session endpoints

## ❌ Step 3 - Activity / Tasks / Approvals (plan_backend.md §3)
- ❌ Activity feed
- ❌ Task lifecycle + events replay
- ❌ Action proposals/approve/deny/audit with idempotency+hash+expiry

## ❌ Step 4 - Ideas (plan_backend.md §4)
- ❌ Ideas list/refresh/accept/dismiss

## ❌ Step 5 - Goals (plan_backend.md §5)
- ❌ Goals CRUD + milestone toggle/status transitions

## ❌ Step 6 - Apps / Connections / Memory / Identity (plan_backend.md §6)
- ❌ Connections/OAuth/capabilities
- ❌ Memory CRUD with policy/audit
- ❌ Agent identity settings persistence (verify/reuse Step 1; do not duplicate)

## ❌ Step 7 - Mail (plan_backend.md §7)
- ❌ Mail read/thread/drafts/import
- ❌ Send via approval action only

## ❌ Step 8 - Calendar (plan_backend.md §8)
- ❌ Calendar read range/detail
- ❌ Create/update/delete via approval action

## ❌ Step 9 - Browser / Agent Computer (plan_backend.md §9)
- ❌ Browser sessions list/create/detail/stream/control/close

## ❌ Step 10 - Files / Documents (plan_backend.md §10)
- ❌ Files list/detail/content/fields/upload/import/fill with signed/authorized access

## ❌ Step 11 - Agent Tools -> Backend Capability Mapping (plan_backend.md §11)
- ❌ Backend tool registry, schema validation, policy gate, approval/receipt integration

## ❌ Step 12 - Cross-Cutting Backend Requirements (plan_backend.md §12)
- ❌ Auth/session hardening
- ❌ Persistence replaces localStorage as source of truth
- ❌ Realtime + replay
- ❌ Action safety/idempotency/audit
- ❌ Object storage + signed URLs
- ❌ Workers/jobs
- ❌ Search/indexing
- ❌ Permissions/privacy/redaction
- ❌ Observability/metrics/traces/rate limits
