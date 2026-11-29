# Helm Backend Implementation Reference

> **Assistant rule:** On every new session, read `implement.md`, `book-apr.md`, `steps.md`, and `test.md` first. Then report: "I remember everything" and summarize current step/status from these files. Always update `implement.md` and `book-apr.md` when work changes. Mark items ✅ only when completed and verified.
> **Session-start command:** When user says "read implement.md", read `implement.md`, `book-apr.md`, `test.md`, and `Plan_Backend.md`; follow session-start rule: report "I remember everything", summarize current backend status, and tell the next step from `Plan_Backend.md` to execute, referencing `steps.md` for step-wise implementation details, `test.md` for verification checks, and `implement.md` for what is finished.
> **Git rule:** Never commit or push unless the user explicitly asks. Always ask before making any commit or push.
> **Plan source:** `Plan_Backend.md` (repo root) is the original backend implementation plan/order of execution. **Never change anything inside `Plan_Backend.md` unless the user explicitly says ok.** `implement.md` tracks progress/status/memory; `book-apr.md` tracks API-level status/verification; `steps.md` contains step-wise implementation details; `test.md` contains test/checklist cases for implemented work.

## What the assistant must remember
- **Document roles:** `Plan_Backend.md` = original plan (read-only unless user explicitly approves changes). `steps.md` = detailed step-wise implementation guide. `test.md` = test/checklist for verifying implemented work. `implement.md` = single source of truth for rules, memory, status, finished/achieved work. `book-apr.md` = API-level verification/evidence log only (no duplicated rules/status checklists).
- **Current execution status:** Step 0 is completed and verified. Step 1 is the next execution step. Steps 2-12 are planned.
- **Test tracking:** `test.md` contains S0-S12 verification cases; update test statuses/evidence as work is implemented and verified.
- **Safety/process:** Never commit/push without explicit user request; ask before commit/push. No overlapping work - check plan/steps/trackers before implementing; record dependencies vs duplicates. Mark ✅ only when completed and verified.
- **Step 1 overlap note:** Agent identity persistence appears in Plan §1 and §6. Treat Step 1 `GET/PATCH /v1/agent/identity` as the owning implementation; Step 6 should verify/reuse it, not duplicate it.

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
- `/v1/ready` reports DB/Redis as `not_configured` until wired.
- Auth is a dev scaffold; replace with real session/OIDC before production.
- DB/migrations, idempotency storage, real audit/event persistence still pending for Step 1+.
- Detailed API/status log maintained in `book-apr.md`.

---

## ❌ Step 1 - App Shell / Navigation / Identity (plan_backend.md §1)
- ❌ `GET /v1/me` real user/profile from DB/session
- ❌ `GET/PATCH /v1/agent/identity` persisted identity
- ❌ `GET/PATCH /v1/me/preferences` persisted preferences/theme sync
- ❌ `GET /v1/workspace/summary` counts/badges/active task
- ❌ Threads: `GET/POST /v1/threads`, `PATCH /v1/threads/:id`, `POST /v1/threads/:id/archive`
- ❌ Notifications: `GET /v1/notifications`, `PATCH /v1/notifications/:id/read`, `POST /v1/notifications/read-all`
- ❌ Frontend `store.tsx` wired to backend for shell data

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
