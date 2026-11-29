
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
- [ ] `pnpm install` completes at repo root.
- [ ] `apps/api/.env` exists (from `.env.example`).
- [ ] `pnpm dev:api` starts without errors.
- [ ] `/health` responds OK.
- [ ] Before §1 implementation: DB/migrations wired, env validated with Zod, request ID + error envelope + auth/owner-scope middleware scaffolded.
