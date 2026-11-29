
## 0. Backend installation and setup (do this first)

**Goal:** get a clean backend skeleton running before implementing §1+ APIs. This is the required install/setup baseline.

### 0.1 Prerequisites
- **Node.js** 22.x LTS (min 20.19+)
- **pnpm** 10.x (`corepack enable` or install pnpm)
- **Docker Desktop** (recommended for Postgres/Redis/object store during backend development)
- **Git**
- Optional now, required later: Postgres 16, Redis, S3-compatible object store (MinIO), OAuth credentials for Google connectors

### 0.2 Install dependencies
From repo root:

```powershell
pnpm install
```

If you only need backend deps:

```powershell
pnpm --filter @helm/api install
```

### 0.3 Environment setup
Create API env file:

```powershell
Copy-Item apps\api\.env.example apps\api\.env
```

Minimum `apps/api/.env` values for current backend:

```env
PORT=8787
OPENAI_API_KEY=        # optional now; required for real AI chat
OPENAI_MODEL=gpt-4o-mini
```

Planned backend skeleton env (add as you implement Phase 0/§1+):

```env
NODE_ENV=development
DATABASE_URL=postgres://helm:helm@localhost:5432/helm
REDIS_URL=redis://localhost:6379
SESSION_SECRET=replace-with-long-random-secret
CORS_ORIGIN=http://localhost:5173
OBJECT_STORE_ENDPOINT=http://localhost:9000
OBJECT_STORE_BUCKET=helm
OBJECT_STORE_ACCESS_KEY=minio
OBJECT_STORE_SECRET_KEY=minio123
```

> Never commit `.env` or secrets. Use `.env.example` for safe defaults only.

### 0.4 Backend skeleton dependencies (install when starting implementation)
Current API has Express/CopilotKit/OpenAI. For the backend plan, add as needed:

```powershell
pnpm --filter @helm/api add zod pino pino-pretty dotenv
pnpm --filter @helm/api add -D @types/node
# When adding DB (pick one):
pnpm --filter @helm/api add drizzle-orm pg
pnpm --filter @helm/api add -D drizzle-kit @types/pg
# or Prisma equivalent
```

Add Redis/object-store/auth/queue libs only when their step requires them.

### 0.5 Local infra (when DB-backed APIs start)
Add `docker-compose.yml` (or `infra/docker-compose.yml`) for dev services:

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: helm
      POSTGRES_PASSWORD: helm
      POSTGRES_DB: helm
    ports: ["5432:5432"]
    volumes: ["helm_pg:/var/lib/postgresql/data"]
volumes:
  helm_pg:
```

Run:

```powershell
docker compose up -d postgres
```

### 0.6 Run backend
Development:

```powershell
pnpm dev:api
# or full stack
pnpm dev
```

Build/start:

```powershell
pnpm --filter @helm/api build
pnpm --filter @helm/api start
```

### 0.7 Verify installation
- API health: `http://localhost:8787/health` returns `{ "ok": true, "service": "helm-api" }`
- Chat config: `GET http://localhost:8787/api/chat` returns `{ "configured": false|true, "model": "..." }`
- Web app: `http://localhost:5173` loads and can reach API via Vite proxy.

### 0.8 Step 0 exit checklist
- [x] `pnpm install` completes at repo root.
- [x] `apps/api/.env` exists (from `.env.example`).
- [x] `pnpm dev:api` starts without errors.
- [x] `/health` responds OK.
- [x] Before §1 implementation: DB/migrations wired, env validated with Zod, request ID + error envelope + auth/owner-scope middleware scaffolded.

---

## 1. App Shell / Navigation / Identity (Plan §1, completed and signed off 2026-11-29)

**Goal:** Replace Step 0 shell scaffolds with DB-backed, owner-scoped identity/preferences/threads/notifications/workspace summary, and wire frontend shell state to backend. Implementation steps live here; verification lives in `test.md`. Mark complete only when verified and recorded in `implement.md`/`book-apr.md`.

> **Path convention:** Existing backend uses `/v1/*`. Implement Step 1 as `/v1/*` endpoints (map Plan §1 `/api/*` names to `/v1/*`). Do not break legacy `/api/chat` and `/health`.
> **Overlap rule:** Agent identity persistence appears in Plan §1 and §6. Step 1 owns `GET/PATCH /v1/agent/identity`; Step 6 verifies/reuses only.

### 1.1 Prerequisites / gate (satisfy before feature work)
- [x] Confirm Step 0 baseline green: `pnpm --filter @helm/api typecheck`, `build`, smoke.
- [x] Provision local DB (Postgres recommended per Step 0.5). Ensure `DATABASE_URL` is set in `apps/api/.env`.
- [x] Add DB stack to `apps/api` (recommended: `drizzle-orm` + `pg` + `drizzle-kit`; alternatives acceptable if documented). Add migration scripts (`db:generate`, `db:migrate`, `db:push`/dev-only as appropriate).
- [x] Create initial migrations/schema for Step 1 entities. Minimum tables:
  - `users` - id, email, name, avatar/profile fields as needed, timestamps.
  - `sessions` (or equivalent) - session id/token hash, user_id, expires_at, created_at; supports DB-backed auth.
  - `user_preferences` - user_id (PK/FK), theme, updated_at.
  - `agent_identities` - user_id (PK/FK), name, tone, avatar, show_chat_updates, updated_at.
  - `threads` - id, user_id, name, archived, is_main, created_at, updated_at.
  - `notifications` - id, user_id, title, body, read, task_id nullable, action_id nullable, created_at.
- [x] Add deterministic dev seed/bootstrap for local user + default identity/preferences/main thread (replace hardcoded `usr_local_dev` scaffold once DB path works).
- [x] Update `/v1/ready` to perform real DB connectivity check; report `database: ok|error` with safe details. Keep Redis `not_configured` unless wired.

### 1.2 Auth / owner-scope foundation
- [x] Replace Step 0 `optionalAuth` dev-user injection with DB-backed session/auth middleware.
- [x] `requireAuth` returns standard 401 envelope when no valid session/user.
- [x] Add owner-scope helper/pattern: every Step 1 query filtered by `user_id`; no cross-user reads/writes.
- [x] Keep local-dev ergonomics (seeded session or dev login endpoint guarded by `NODE_ENV=development`) but do not expose insecure bypass in production.
- [x] Add request validation with Zod for all new bodies/params/query.

### 1.3 Step 1 API implementation
- [x] `GET /v1/me` - real user/profile from DB/session; include preferences/identity summary as needed by UI.
- [x] `PATCH /v1/me/preferences` - validate and persist theme/preferences; readback reflects persisted state.
- [x] `GET /v1/agent/identity` - return persisted agent identity (owner-scoped).
- [x] `PATCH /v1/agent/identity` - persist name/tone/avatar/showChatUpdates; validate enums/lengths.
- [x] `GET /v1/workspace/summary` - return counts/badges/active task (unread notifications, awaiting approvals, new ideas, active task). Use real queries where entities exist; return explicit zero/defaults for not-yet-implemented domains.
- [x] Threads:
  - [x] `GET /v1/threads` - user-scoped list, ordered by `updated_at`; exclude archived by default or include flag per API contract.
  - [x] `POST /v1/threads` - create thread (name/defaults), return model.
  - [x] `PATCH /v1/threads/:id` - rename/update allowed fields; owner-scoped.
  - [x] `POST /v1/threads/:id/archive` - archive/unarchive as defined; owner-scoped; main thread rules explicit.
- [x] Notifications:
  - [x] `GET /v1/notifications` - user-scoped, newest first, deep-link fields (`taskId`, `actionId`).
  - [x] `PATCH /v1/notifications/:id/read` - mark read; idempotent.
  - [x] `POST /v1/notifications/read-all` - mark all unread as read; idempotent.
- [x] All endpoints use standard error envelope, request ID, structured logs with redaction, and no secret/PII leakage. (Automated/API smoke verified; full log spot-check still recommended.)

### 1.4 Frontend shell wiring (`apps/web/src/store.tsx`)
- [x] Add API client/helpers for Step 1 endpoints (fetch wrapper with credentials, JSON/error handling).
- [x] Replace localStorage source-of-truth for migrated shell fields: current user/profile, preferences/theme sync, agent identity, threads list/active thread metadata, notifications.
- [x] Keep non-migrated domains functional (chat messages/cards, workspace mock data) until later steps; isolate migration boundaries clearly.
- [x] On auth failure, surface actionable UI state; do not silently fall back to stale cross-user data. (Code path present; physical UI sign-off pending.)
- [x] Verify thread create/rename/archive and notification read/read-all update UI from backend responses. (API smoke verified; physical UI sign-off pending.)

### 1.5 Docs / tracking handoff
- [x] After implementation, run verification using `test.md` (Immediate testing workflow + S1-01..S1-16). Do not duplicate test cases here; `test.md` is the verification authority.
- [x] Record API evidence in `book-apr.md`.
- [x] Update `implement.md` Step 1 checklist, current status, and any follow-ups/deferred items.
- [x] If behavior/contract differs from Plan §1, record in `implement.md` (do not edit `Plan_Backend.md` without explicit approval).

### 1.6 Step 1 exit checklist
- [x] DB-backed auth/owner-scope enforced for Step 1 endpoints.
- [x] Identity/preferences persisted in DB; Step 1 identity endpoint is canonical for Step 6 reuse.
- [x] Threads and notifications persisted and owner-scoped.
- [x] Workspace summary returns real counts where available.
- [x] Frontend shell reads/writes migrated fields through backend (code wired/typechecked).
- [x] `test.md` S1-01..S1-16 verified and `appprove.md` P1-P7 physically signed off by user (2026-11-29). Step 1 marked complete.
