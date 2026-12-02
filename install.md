# Helm Docker Install

## Prerequisites
- Docker Desktop (Windows/macOS) or Docker Engine + Docker Compose plugin (Linux)
- Git
- Ports free: `5173` (web), `8787` (API), `5432` (Postgres)

## 1. Clone and configure

```powershell
git clone <your-repo-url> HelmUI
cd HelmUI
Copy-Item .env.docker.example .env
# Optional: edit .env for OPENAI_API_KEY / LLM_* / SESSION_SECRET
```

`.env` location: repo root, same folder as `docker-compose.yml`. Do not commit `.env`.

## 2. Build images

```powershell
# Build all Docker images (postgres uses official image; api/web are built locally)
docker compose build

# Optional: build individually
docker compose build api
docker compose build web

# Optional: force clean rebuild
docker compose build --no-cache
```

## 3. Run

```powershell
# Start all services in background
docker compose up -d

# Build and start in one command
docker compose up -d --build

# Start and watch logs in foreground
docker compose up --build

# Start/restart a single service
docker compose up -d --build api
docker compose up -d --build web

# Optional: start Live Desktop runtime (separate KDE container/profile)
docker compose --profile desktop up -d --build desktop
```

Services started by `docker-compose.yml`:
- `postgres` — Postgres 16 with persistent `helm_pg` volume, port `5432`
- `api` — Helm API, runs DB migrations on startup, port `8787`
- `web` — production web build served by Nginx, port `5173`, proxies `/v1/*` and `/api/*` to API
- `desktop` (optional profile) — Live Desktop (KDE/Selkies) runtime, ports `3000/3001/8080`, persistent `helm_kde_config` volume

## 4. Verify

```powershell
docker compose ps
Invoke-RestMethod http://localhost:8787/v1/health
Invoke-RestMethod http://localhost:8787/v1/ready
```

Expected:
- `docker compose ps` shows `postgres`, `api`, `web` healthy/running
- `/v1/health` returns `ok:true`
- `/v1/ready` returns `ok:true` with database check ok

Open: `http://localhost:5173`

## 5. Logs

Runtime logs can be viewed with Docker and also saved in `logs/`:

```powershell
# live
docker compose logs -f
docker compose logs -f api
docker compose logs -f web
docker compose logs -f postgres

# save snapshots into logs/
docker compose logs --no-color api > logs/api.log
docker compose logs --no-color web > logs/web.log
docker compose logs --no-color postgres > logs/postgres.log
```

## 6. Stop / reset

```powershell
# Stop containers
docker compose stop

# Stop and remove containers/network
docker compose down

# Destructive reset including DB volume
docker compose down -v
```

## Troubleshooting

- **Port in use**: stop local `pnpm dev`, Vite, or old Postgres using `5173/8787/5432`.
- **API unhealthy**: `docker compose logs api` (check DB connection/migrations/env).
- **Web loads but API calls fail**: confirm `docker compose ps` shows `api` healthy; check `docker compose logs web`.
- **Docker build cache/buildx errors**: `docker buildx prune -af`, restart Docker Desktop, retry `docker compose up -d --build`.
- **Chat shows scripted/demo response**: set `OPENAI_API_KEY` or `LLM_API_KEY` in root `.env`, then `docker compose up -d --force-recreate api`.

## 7. Manual Docker commands (build + run, no Compose)

Use this if you want explicit `docker build` / `docker run` commands. Run from repo root.

```powershell
# Shared network (required: web/nginx proxies to hostname "api")
docker network create helmui-net

# 1) Postgres (official image, no build)
docker run -d --name helmui-postgres --network helmui-net -p 5432:5432 `
  -e POSTGRES_USER=helm -e POSTGRES_PASSWORD=helm -e POSTGRES_DB=helm `
  -v helmui_pg:/var/lib/postgresql/data `
  postgres:16

# 2) API (build + run)
docker build -t helmui-api -f apps/api/Dockerfile .
docker run -d --name helmui-api --network helmui-net --network-alias api -p 8787:8787 `
  -e NODE_ENV=production -e PORT=8787 `
  -e DATABASE_URL=postgres://helm:helm@helmui-postgres:5432/helm `
  -e CORS_ORIGIN=http://localhost:5173 `
  -e SESSION_SECRET=dev-session-secret-change-me `
  # Optional AI:
  # -e OPENAI_API_KEY=... -e OPENAI_MODEL=gpt-4o-mini `
  # -e LLM_API_KEY=... -e LLM_BASE_URL=... -e LLM_MODEL=... `
  helmui-api

# 3) Web (build + run)
docker build -t helmui-web -f apps/web/Dockerfile .
docker run -d --name helmui-web --network helmui-net -p 5173:80 `
  helmui-web
```

Verify:

```powershell
docker ps
Invoke-RestMethod http://localhost:8787/v1/health
Invoke-RestMethod http://localhost:8787/v1/ready
```

Stop/remove manual containers:

```powershell
docker rm -f helmui-web helmui-api helmui-postgres
docker network rm helmui-net
# Optional: docker volume rm helmui_pg
```
