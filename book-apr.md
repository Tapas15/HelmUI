# Helm Backend API Evidence Log (book-apr.md)

> **Role:** API-level verification/evidence log only. `implement.md` is the single source of truth for rules, memory, progress, and current status. Read `implement.md` first; update this file only with endpoint evidence (status, verification date, notes/issues).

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
| 1 | POST | `/v1/auth/dev-session` | Dev-only session bootstrap | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/auth/logout` | Logout/invalidate session | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/me` | Current user/profile/preferences/identity/summary | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/me/preferences` | Persist preferences/theme | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/agent/identity` | Get agent identity | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/agent/identity` | Update agent identity | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/workspace/summary` | Workspace counts/badges/active task | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/threads` | List threads | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/threads` | Create thread | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/threads/:id` | Rename/update thread | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/threads/:id/archive` | Archive thread | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/notifications` | List notifications | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/notifications/:id/read` | Mark notification read | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/notifications/read-all` | Mark all notifications read | Working | Yes (2026-11-29) | Signed off Step 1. |
| 2 | GET | `/v1/threads/:id/messages` | Load persisted thread messages | Working | Yes (2026-11-29) | Payload smoke + user physical sign-off. |
| 2 | POST | `/v1/threads/:id/messages` | Persist thread message | Working | Yes (2026-11-29) | Persists message/cards/toolTrace; signed off. |
| 2 | POST | `/v1/chat/runs` | Create chat run (SSE/JSON) | Working | Yes (2026-11-29) | SSE/JSON smoke + user physical sign-off. |
| 2 | POST | `/v1/chat/:runId/cancel` | Cancel chat run | Working | Yes (2026-11-29) | In-flight cancel smoke + user physical sign-off. |
| 2 | GET | `/v1/chat/runs/:runId` | Read chat run | Working | Yes (2026-11-29) | Owner-scoped; Step 2 sign-off. |
| 2 | POST | `/v1/chat/messages/:id/choices` | Persist choice selection | Working | Yes (2026-11-29) | Payload smoke + user physical sign-off. |
| 2 | POST | `/v1/files/upload` | Upload attachment metadata stub | Working (metadata stub) | Yes (2026-11-29) | Payload smoke + user physical sign-off; binary/object storage deferred to Step 10. |
| 2 | GET | `/v1/computer/session` | Get latest computer session | Working (stub) | Yes (2026-11-29) | Smoke + user physical sign-off; runtime deferred to Step 9. |
| 2 | POST | `/v1/computer/session` | Create computer session | Working (stub) | Yes (2026-11-29) | Smoke + user physical sign-off; runtime deferred to Step 9. |
| 2 | POST | `/v1/computer/actions` | Queue computer action | Working (stub) | Yes (2026-11-29) | Smoke + user physical sign-off; runtime deferred to Step 9. |
| 2 | GET | `/v1/tasks/:id` | Task hydration stub | Working (501 contract) | Yes (2026-11-29) | Contract smoke + user physical sign-off; real hydration deferred to Step 3. |
| 2 | GET | `/v1/browsers/:id` | Browser hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; real hydration deferred to Step 9. |
| 2 | GET | `/v1/files/:id` | File hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; real hydration deferred to Step 10. |
| 2 | GET | `/v1/artifacts/:id` | Artifact hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; deferred. |
| 2 | GET | `/v1/actions/:id` | Action hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; real hydration implemented in Step 3. |

## Step 3 - Activity / Tasks / Approvals (in progress, partial physical verification 2026-11-29)

| Method | Path | Status | Evidence | Notes |
|---|---|---|---|---|
| GET | `/v1/activity` | 🧪 Smoke/API verified; P3-01 PASS | `payload_api/step3/test_step3.py` 19/19 PASS | Owner-scoped persisted activity feed. |
| GET/POST | `/v1/actions`, `/v1/actions?status=awaiting_review` | 🧪 Smoke verified | Step 3 payload smoke PASS | Create/list/awaiting filter; hash+expiry+audit. |
| GET | `/v1/actions/:id` | 🧪 Smoke verified | Step 3 payload smoke PASS | Owner-scoped detail; replaces Step 2 hydration 501. |
| POST | `/v1/actions/:id/approve` | 🧪 Smoke/API verified; P3-02 PASS | Step 3 payload smoke PASS | Idempotent; deferred external execution recorded as `outcome_unknown`. |
| POST | `/v1/actions/:id/deny` | 🧪 Smoke/API verified; P3-03 PASS | Step 3 payload smoke PASS | Idempotent/audited. |
| GET | `/v1/actions/:id/audit` | 🧪 Smoke verified | Step 3 payload smoke PASS | Ordered audit trail. |
| GET/POST | `/v1/tasks` | 🧪 Smoke verified; P3-04 FAIL | Step 3 payload smoke PASS | Create/list; **physical UI delegate/create task failed - redesign pending**. |
| GET | `/v1/tasks/:id` | 🧪 Smoke verified; P3-05 FAIL | Step 3 payload smoke PASS | Owner-scoped detail; **physical task detail/events failed - redesign pending**. |
| GET | `/v1/tasks/:id/events` | 🧪 Smoke verified; P3-05 FAIL | Step 3 payload smoke PASS | Ordered replay; **physical task detail/events failed - redesign pending**. |
| POST | `/v1/tasks/:id/input` | 🧪 Smoke verified; P3-06 FAIL | Step 3 payload smoke PASS | **Physical task input failed - redesign pending**. |
| POST | `/v1/tasks/:id/cancel` | 🧪 Smoke verified; P3-06 FAIL | Step 3 payload smoke PASS | Idempotent; **physical task cancel failed - redesign pending**. |
| GET | `/v1/workspace/summary` | 🧪 Smoke verified; P3-07 pending | Step 3 payload smoke PASS | `awaitingApprovals`/`activeTask` derived from Step 3 tables. |
| GET | `/v1/agent/status` | 🧪 Smoke verified | Step 3 payload smoke 19/19 PASS | Derived from persisted task state; no SSE/worker runtime in Step 3. |

**Pending before Step 3 sign-off:** P3-04/05/06 redesign + re-verification; P3-07 physical verification; full sign-off in `appprove.md`.

## Step Evidence

### Step 0 - Backend Installation and Setup
- **Verified:** 2026-11-28 (dev server smoke test).
- **Evidence:**
  - `pnpm --filter @helm/api typecheck` pass
  - `pnpm --filter @helm/api build` pass
  - Smoke: `/health`, `/v1/health`, `/v1/ready`, `/api/chat`, `/v1/me`, unknown 404
- **Key files:** `apps/api/src/app.ts`, `index.ts`, `config/env.ts`, `lib/logger.ts`, `middleware/request-id.ts`, `middleware/errors.ts`, `middleware/auth.ts`, `routes/health.ts`, `routes/chat.ts`, `routes/me.ts`, `types/express.d.ts`, `apps/api/.env.example`.
- **Known issues / pending verification:**
  - DB/Redis connections and real readiness checks
  - Real session/OIDC auth and owner scoping from DB
  - Persistent preferences/identity
  - Idempotency storage, audit/event DB persistence
  - Real OpenAI/CopilotKit runtime verification with API key


