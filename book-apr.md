# Helm Backend API Reference Book (book-apr.md)

> **Tracking rule:** This file is the detailed API/status log. `implement.md` is the source-of-action/progress tracker. Always read `implement.md` first at session start, then update both files when work changes.
> **Plan source:** `Plan_Backend.md` (repo root) defines the implementation order/steps to follow.

## Product/Deployment Context (remember always)
- **Product direction:** Cross-platform app (web, desktop/Tauri, mobile/Capacitor) with cloud-deployed backend.
- **Business model:** User's business decision; codebase may be open-source or closed-source later. Keep architecture flexible and avoid hard-coding distribution assumptions.
- **Workflows:** Support user/business workflows as first-class product capability (tasks, approvals, automations, integrations, auditability).
- **Design implication:** Backend APIs must stay portable, secure, multi-device ready, and deployable to cloud environments.

## Session Start Rule (for assistant)
- On every new session: read `implement.md` and `book-apr.md`.
- When user says "read implement.md", read `implement.md`, `book-apr.md`, and `Plan_Backend.md`; follow session-start rule: report "I remember everything", summarize current backend status, and tell the next step from `Plan_Backend.md`.
- Report: "I remember everything" and summarize current step/status from these files.
- Follow `Plan_Backend.md` order; do not skip cross-cutting safety requirements for implemented APIs.
- **Git rule:** Never commit or push unless the user explicitly asks. Always ask before making any commit or push.
- When a task/goal is achieved and verified, strike it through in `implement.md` and mark verified here.

## Current Snapshot
- **Current step:** Step 0 complete; Step 1 next.
- **Last verified:** 2026-11-28 - Step 0 smoke test via dev server.
- **Verified working:** `/health`, `/v1/health`, `/v1/ready`, `/api/chat`, `/v1/me`, unknown route 404 envelope.
- **Known not fully working / scaffolded:** DB/Redis not configured, auth is local dev scaffold, no DB persistence/idempotency/audit storage, CopilotKit requires `OPENAI_API_KEY`.

## API Status Log

| Step | Method | Path | Purpose | Status | Verified | Notes |
|---|---|---|---|---|---|---|
| 0 | GET | `/health` | Legacy liveness/health | Working | Yes (2026-11-28) | Returns `{"ok":true,"service":"helm-api"}`. |
| 0 | GET | `/v1/health` | v1 liveness | Working | Yes (2026-11-28) | Returns `{"ok":true,"service":"helm-api","version":"0.1.0"}`. |
| 0 | GET | `/v1/ready` | Readiness/dependency status | Working (scaffold) | Yes (2026-11-28) | Returns `api:ok`, `database:not_configured`, `redis:not_configured` until wired. |
| 0 | GET | `/api/chat` | Chat provider/config status | Working | Yes (2026-11-28) | Returns `{"configured":false,"model":"gpt-4o-mini"}` without key. |
| 0 | POST | `/api/chat` | Chat proxy/tool-call pass-through | Implemented, not smoke-tested with key | Partial | Requires `OPENAI_API_KEY` for real model call; returns structured 503 when missing. |
| 0 | ALL | `/api/copilotkit` | CopilotKit runtime endpoint | Implemented, not smoke-tested with key | Partial | Returns 503 when `OPENAI_API_KEY` missing. |
| 0 | GET | `/v1/me` | Current user/preferences scaffold | Working (scaffold) | Yes (2026-11-28) | Returns local dev user `usr_local_dev` and default theme. |
| 0 | PATCH | `/v1/me/preferences` | Preferences update scaffold | Implemented, not smoke-tested | Partial | Accepts `theme`; not persisted to DB yet. |
| 0 | ANY | unknown route | 404 error envelope | Working | Yes (2026-11-28) | `404 {"error":{"code":"not_found","message":"Route not found","retryable":false}}` with `x-request-id`. |

## Step-by-Step Implementation Record

### ~~Step 0 - Backend Installation and Setup~~
- **Goal achieved:** Modular backend skeleton, env validation, request IDs, error envelope, logging/redaction, auth scaffold, baseline endpoints, build/typecheck/smoke verified.
- **Key files:** `apps/api/src/app.ts`, `index.ts`, `config/env.ts`, `lib/logger.ts`, `middleware/request-id.ts`, `middleware/errors.ts`, `middleware/auth.ts`, `routes/health.ts`, `routes/chat.ts`, `routes/me.ts`, `types/express.d.ts`, `apps/api/.env.example`.
- **Verification evidence:**
  - `pnpm --filter @helm/api typecheck` pass
  - `pnpm --filter @helm/api build` pass
  - Smoke: `/health`, `/v1/health`, `/v1/ready`, `/api/chat`, `/v1/me`, unknown 404
- **Not working / pending:**
  - DB/Redis connections and real readiness checks
  - Real session/OIDC auth and owner scoping from DB
  - Persistent preferences/identity
  - Idempotency storage, audit/event DB persistence
  - Real OpenAI/CopilotKit runtime verification with API key

### Step 1 - App Shell / Navigation / Identity (plan_backend.md §1)
- [ ] `GET /v1/me` real user/profile from DB/session
- [ ] `GET/PATCH /v1/agent/identity`
- [ ] `GET/PATCH /v1/me/preferences` persisted
- [ ] `GET /v1/workspace/summary`
- [ ] Threads APIs
- [ ] Notifications APIs
- [ ] Frontend shell wired to backend

### Step 2 - Chat / AI (plan_backend.md §2)
- [ ] Persisted messages/runs/streaming
- [ ] Cancel run
- [ ] Card hydration, choices, attachments, computer session

### Step 3 - Activity / Tasks / Approvals (plan_backend.md §3)
- [ ] Activity feed
- [ ] Task lifecycle/events replay
- [ ] Action proposals/approve/deny/audit with safety guarantees

### Steps 4-12
- [ ] Follow `plan_backend.md` §4-§12 in order; update this log after each implemented API.

## Update Checklist (every time work is done)
- [ ] Read `implement.md` and `book-apr.md`.
- [ ] Implement API/change.
- [ ] Run tests/typecheck/build/smoke checks.
- [ ] Update `implement.md` status; strike through completed/verified goals.
- [ ] Update this file with endpoint status, verification date, and known issues.
- [ ] Record next step clearly.
