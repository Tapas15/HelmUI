# Run HelmUI + KDE Computer (one command)

Runs **HelmUI stack** (Postgres + API + Web) and the **standalone KDE Computer** container from `kde-computer/README.md` simultaneously.

> The two KDE runtimes are different containers:
> - `helmui-desktop-1` (optional compose profile) — HelmUI-integrated desktop config
> - `debian-kde` (standalone, per `kde-computer/README.md`) — independent KDE computer container

This one-command flow runs HelmUI + the standalone `debian-kde` container with **non-conflicting ports**.

## Prerequisites
- Docker Desktop / Docker Engine + Compose
- Ports free: `5173`, `8787`, `5432` (HelmUI), `3002`, `3003`, `8082` (standalone KDE)



## One command (PowerShell, from repo root)

```powershell
docker compose up -d --build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; docker build -f kde-computer/debian-kde.Dockerfile -t debian-kde ./kde-computer; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; docker rm -f debian-kde 2>$null; docker run -d --name debian-kde -p 3000:3000 -p 3001:3001 -p 8080:8080 -e PUID=1000 -e PGID=1000 -e TZ=UTC -e KDE_CONTROL_TOKEN=change-me -v debian-kde-config:/config --shm-size=4gb debian-kde
```



## What it does
1. `docker compose up -d --build` — builds/starts HelmUI: `postgres`, `api`, `web`
2. `docker build ... debian-kde` — builds standalone KDE image from `kde-computer/debian-kde.Dockerfile`
3. `docker rm -f debian-kde` — replaces any existing standalone container
4. `docker run ... debian-kde` — starts standalone KDE computer with its own name/ports/volume

## URLs
| Service | URL |
|---|---|
| HelmUI Web | http://localhost:5173 |
| HelmUI API health | http://localhost:8787/v1/health |
| HelmUI API ready | http://localhost:8787/v1/ready |
| KDE Computer (standalone) | http://localhost:3002 |
| KDE Computer HTTPS | https://localhost:3003 |
| KDE Control API | http://localhost:8082/health |

## Verify
```powershell
docker compose ps
docker ps --filter name=debian-kde
Invoke-RestMethod http://localhost:8787/v1/health
Invoke-RestMethod http://localhost:8787/v1/ready
Invoke-RestMethod http://localhost:8082/health
```

## Logs
```powershell
docker compose logs -f api web postgres
docker logs -f debian-kde
```

## Stop
```powershell
docker compose down
docker stop debian-kde; docker rm debian-kde
```

## Full reset (destructive: removes volumes)
```powershell
docker compose down -v
docker rm -f debian-kde; docker volume rm debian-kde-config
docker builder prune -a 
```

## First-run BrowserOS Neo check

After rebuild/start, open the KDE desktop and accept the BrowserOS Neo first-run popup.

```powershell
# Standalone debian-kde (ports 3000/3001/8080 in the simple run)
docker exec debian-kde bash -c "pgrep -af browserclaw | head -1; echo '---'; DISPLAY=:1 xwininfo -root -tree | grep -i browser"

# Manual relaunch inside container (if you closed it)
docker exec debian-kde bash -c 'DISPLAY=:1 HOME=/config XDG_CONFIG_HOME=/config/.config XDG_CACHE_HOME=/config/.cache XDG_DATA_HOME=/config/.local/share XDG_RUNTIME_DIR=/config/.XDG DBUS_SESSION_BUS_ADDRESS=$(tr "\0" "\n" < /proc/$(pgrep -u abc plasmashell | head -1)/environ | awk -F= "/^DBUS_SESSION_BUS_ADDRESS=/{print substr(\$0,index(\$0,\$2))}") s6-setuidgid abc /usr/bin/browserclaw --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox >/tmp/browserclaw-autostart.log 2>&1 & disown'
```

For the compose `desktop` profile, use `docker compose --profile desktop exec desktop ...` with the same command.


docker compose up -d --build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; docker build -f kde-computer/debian-kde.Dockerfile -t debian-kde ./kde-computer; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; docker rm -f debian-kde 2>$null; docker run -d --name debian-kde -p 3000:3000 -p 3001:3001 -p 8080:8080 -e PUID=1000 -e PGID=1000 -e TZ=UTC -e KDE_CONTROL_TOKEN=change-me -v debian-kde-config:/config --shm-size=4gb debian-kde


docker rm -f debian-kde
docker volume rm debian-kde-config
docker run -d --name debian-kde -p 3000:3000 -p 3001:3001 -p 8080:8080 -e PUID=1000 -e PGID=1000 -e TZ=UTC -e KDE_CONTROL_TOKEN=change-me -v debian-kde-config:/config --shm-size=4gb debian-kde

## remove everything 
docker ps -aq | ForEach-Object { docker rm -f $_ }; docker system prune -a --volumes -f



cd HelmUI
docker compose up -d postgres browser-worker
docker compose stop api web   # avoid port conflicts

# Terminal 1
cd apps\api
pnpm dev

# Terminal 2
cd ..\..
pnpm dev:web



# Build and start browser worker
docker compose up -d --build browser-worker

# Verify
docker ps --filter name=helmui-browser-worker-1 --format "{{.Names}} {{.Status}} {{.Ports}}"

docker logs --tail 20 helmui-browser-worker-1


docker compose down -v --remove-orphans

docker compose --profile desktop up -d --build desktop

docker compose up -d postgres browser-worker



# 1) Infra (clean start)
docker compose down -v --remove-orphans
docker compose up -d postgres browser-worker
docker compose --profile desktop up -d --build desktop   # optional, for Desktop mode

# 2) DB migrations (required after fresh DB)
$env:DATABASE_URL="postgres://helm:helm@localhost:5432/helm"
pnpm --filter @helm/api exec drizzle-kit migrate --config drizzle.config.ts

# 3) Run HelmUI locally (no Docker rebuild for code changes)
pnpm dev


# from HelmUI/
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -match 'HelmUI\\apps\\(api|web)' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

pnpm dev




# REmember to fresh rerun - setup postgress and computer and rest run in dev mode 


# 1) Kill local HelmUI node processes (API/web dev)
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -match 'HelmUI\\apps\\(api|web)' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

# 2) Clean Docker for this project (containers + volumes)
docker compose --profile desktop down -v --remove-orphans

# 3) Start fresh infra
docker compose up -d postgres browser-worker
docker compose --profile desktop up -d --build desktop   # optional

# 4) Wait for healthy, then migrate fresh DB
$env:DATABASE_URL="postgres://helm:helm@localhost:5432/helm"
pnpm --filter @helm/api exec drizzle-kit migrate --config drizzle.config.ts

# 5) Run HelmUI
pnpm dev