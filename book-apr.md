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
