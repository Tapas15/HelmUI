# Helm Backend Implementation Reference

> **Assistant rule:** On every new session, read `implement.md`, `book-apr.md`, `steps.md`, and `test.md` first. Then report: "I remember everything" and summarize current step/status from these files. Always update `implement.md` and `book-apr.md` when work changes. Mark items ✅ only when completed and verified.
> **Strict pre-work rule:** Before doing anything, read `implement.md` first and follow its rules/doc roles/step flow. Never jump into implementation by yourself. Do not create code, schema, migrations, routes, tests, or tracker updates for a step before the required step documents are prepared and the work is aligned to the current approved step.
> **Session-start command:** When user says "read implement.md", read `implement.md`, `book-apr.md`, `test.md`, and `Plan_Backend.md`; follow session-start rule: report "I remember everything", summarize current backend status, and tell the next step from `Plan_Backend.md` to execute, referencing `steps.md` for step-wise implementation details, `test.md` for verification checks, and `implement.md` for what is finished.
> **Rules lock:** Treat all rules in `implement.md` as read-only by default. Never change/add/remove/reword rules automatically. Only modify rules when I explicitly ask you to change rules; otherwise follow them exactly as written.
> **Plan source:** `Plan_Backend.md` (repo root) is the original backend implementation plan/order of execution. **Never change anything inside `Plan_Backend.md` unless the user explicitly says ok.** `implement.md` tracks progress/status/memory; `book-apr.md` tracks API-level status/verification; `steps.md` contains step-wise implementation details; `test.md` contains test/checklist cases for implemented work.

## What the assistant must remember
- **Document roles:** `Plan_Backend.md` = original plan (read-only unless user explicitly approves changes). `steps.md` = detailed step-wise implementation guide (how to build; no test-case duplication). `test.md` = verification/test authority (immediate workflow + test cases; no feature implementation details). `implement.md` = single source of truth for rules, memory, status, finished/achieved work. `book-apr.md` = API-level verification/evidence log only (no duplicated rules/status checklists). `appprove.md` = physical/manual app verification record for the user (what was tested by assistant, what user should physically verify/sign off). `working_api.md` = stepwise API reference: implemented/working/verified APIs by step, including upcoming planned APIs and sign-off status. `payload_api/` = stepwise Python API payload/smoke scripts for sign-off verification (`step0`..`step12`); scripts must be updated as APIs are implemented. `doces-apis-.md` = stepwise API documentation: for each API include purpose, used-in (frontend/backend or not used yet), payload test, request/response JSON sample, and pass/fail/sign-off status.
- **`doces-apis-.md` order/preservation rule:** Maintain `doces-apis-.md` in strict execution order from Step 0 to Step 12. For each step, add/update that step's section in place as work progresses; never delete, rewrite, or modify already implemented/signed-off API entries from previous steps except to append an explicit dated correction note approved by the user. Keep future step sections as planned placeholders until implemented.
- **Change-approval rule:** Before modifying, deleting, or adding anything outside the normal planned step execution updates (especially previously implemented/signed-off tracker entries, Plan/contract behavior, or destructive file changes), ask the user for confirmation and record the decision in `implement.md` when relevant.
- **Rules lock (mandatory):** Treat all rules in `implement.md` as read-only by default. Never change, add, remove, or reword rules automatically. Only modify rules when the user explicitly asks to change rules; otherwise follow them exactly as written.
- **Strict pre-work rule (mandatory):** Before doing anything, read `implement.md` and follow it. Never start implementing by yourself or jump ahead. For any step, first read relevant plan/trackers, then update `steps.md` and fill advance `test.md` targets for that step, then implement only that step. If implementation has already started out of order, stop and ask before continuing.
- **Progress reporting rule:** After completing automated checks, report results and current status to the user. If stopped in the middle, clearly tell the user what is done, what remains next, and any blockers/decisions needed.
- **Step execution rule (strict):** Follow `Plan_Backend.md` order one step at a time. For the current step: write/refresh detailed implementation checklist in `steps.md`; fill advance verification targets in `test.md` before/during implementation; implement; run checks; update `test.md` evidence/status; update `appprove.md` with assistant-executed checks (A*) and user physical verification items (P*); update `book-apr.md`, `working_api.md`, `doces-apis-.md`, `payload_api/stepX`. Do not mark step ✅ until evidence exists and you give explicit physical sign-off.
- **Step close rule:** When everything for a step is implemented, verified with evidence, and you give explicit physical sign-off, immediately update/close that step as ✅ in `implement.md`, `steps.md`, `test.md`, `book-apr.md`, `working_api.md`, `appprove.md`, and `doces-apis-.md` as part of the same completion flow. Format closed steps in `implement.md` like Step 1: heading `## ✅ Step N - ... (Plan_Backend.md §N)`, then `**Completed:**` (scope + sign-off date), `**Verified YYYY-MM-DD:**` (evidence), `**Deferred by plan (not Step N blockers):**` when applicable, and a flat `- ✅ ...` checklist of delivered APIs/capabilities. Do not leave signed-off steps with `[~]`, pending-before-✅, or stale blocker text.
- **Test/appprove boundary:** `test.md` = test cases/verification evidence (S* IDs). `appprove.md` = assistant-executed checks and physical sign-off checklist; assistant checks are recorded as checks/evidence, physical UI confirmation remains yours.
- **Current execution status:**
  - **Step 0:** ✅ completed/verified.
  - **Step 1:** ✅ completed and physically signed off (2026-11-29).
  - **Step 2:** ✅ completed and physically signed off (2026-11-29). Deferred by plan (not blockers): real card hydration (Steps 3/9/10), binary/object storage + thread attach (Step 10), computer runtime/UI (Step 9).
  - **Current next step:** **Step 3 — Activity / Tasks / Approvals** (`Plan_Backend.md` §3). [~] In progress (2026-11-29).
  - **Steps remaining:** 10 (Steps 3–12, Step 3 in progress).
  - **Repo state:** local uncommitted Step 3 work in progress. Backend/API baseline + DB migration 0002 + payload smoke **19/19 PASS**. Physical UI partial sign-off (2026-11-29): P3-01/02/03 PASS; P3-04/05/06 FAIL (user redesigning/planned design change implementation before re-verification); P3-07 pending. Step 3 not closed.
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

## ✅ Step 2 - Chat / AI (Plan_Backend.md §2)

- **Completed:** Backend + frontend chat baseline implemented and physically signed off (2026-11-29). Persisted thread messages, chat runs with SSE/JSON fallback, cancel, choice selection, attachment metadata upload stub, computer session/action stubs, and explicit 501 card-hydration contract stubs; frontend wired in `api.ts`, `store.tsx`, and `Chat.tsx`. Legacy `/api/chat` preserved.
- **Verified 2026-11-29:** DB migration `0001_flashy_miracleman.sql` applied (`thread_messages`, `chat_runs`, `message_attachments`, `computer_sessions`, `choice_selections`). `pnpm --filter @helm/api typecheck/build` and `pnpm --filter @helm/web typecheck` pass. `payload_api/step2/test_step2.py` 10/10 pass. SSE smoke observed `run.started,message.delta,message.completed,run.completed`. In-flight cancel verified (`run.cancelled`, status cancelled, partial assistant text persisted). Physical UI sign-off recorded in `appprove.md`.
- **Deferred by plan (not Step 2 blockers):** Real card hydration (Steps 3/9/10), binary/object storage + thread attach (Step 10), computer runtime/UI (Step 9).
- ✅ Persisted thread messages: `GET/POST /v1/threads/:id/messages`
- ✅ Chat runs/streaming: `POST /v1/chat/runs` (SSE/JSON), `GET /v1/chat/runs/:runId`
- ✅ Cancel run: `POST /v1/chat/:runId/cancel` (idempotent; in-flight cancel evidence recorded)
- ✅ Choice selection: `POST /v1/chat/messages/:id/choices`
- ✅ Attachments metadata stub: `POST /v1/files/upload` (binary/object storage + thread attach deferred to Step 10)
- ✅ Computer session stubs: `GET/POST /v1/computer/session`, `POST /v1/computer/actions` (runtime/UI deferred to Step 9)
- ✅ Card hydration contract stubs: `GET /v1/tasks/:id`, `/v1/browsers/:id`, `/v1/files/:id`, `/v1/artifacts/:id`, `/v1/actions/:id` (501 `not_implemented`; real hydration deferred to owning steps)

## ❌ Step 3 - Activity / Tasks / Approvals (plan_backend.md §3)
- [~] Activity feed - API/store wired; P3-01 physical PASS.
- [~] Action proposals/approve/deny/audit with idempotency+hash+expiry - API smoke PASS; P3-02/P3-03 physical PASS.
- [~] Task lifecycle + events replay/input/cancel - API smoke PASS; P3-04/P3-05/P3-06 physical FAIL (user redesign/design change planned).
- [ ] Workspace summary/badges physical verification - P3-07 pending.
- [ ] **Step 3 sign-off blocked:** redesign/fix/re-verify P3-04/05/06, verify P3-07, then explicit full sign-off in `appprove.md`.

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




