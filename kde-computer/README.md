# Debian KDE Desktop (Docker)

Run a Debian KDE desktop in Docker, accessible in the browser via Selkies/webtop.

## Prerequisites

- Docker Desktop / Docker Engine
- Ports `3000`, `3001`, and `8080` available
- Optional: ports `9010/9011/9110/9210` if you want to expose BrowserOS Neo MCP from host

## Remove config befoe build 
docker rm -f debian-kde
docker volume rm debian-kde-config
docker run -d --name debian-kde -p 3000:3000 -p 3001:3001 -p 8080:8080 -e PUID=1000 -e PGID=1000 -e TZ=UTC -e KDE_CONTROL_TOKEN=change-me -v debian-kde-config:/config --shm-size=4gb debian-kde


## Build

```powershell
docker build -f debian-kde.Dockerfile -t debian-kde .
```

## Run

```powershell
docker run -d --name debian-kde -p 3000:3000 -p 3001:3001 -p 8080:8080 -e PUID=1000 -e PGID=1000 -e TZ=Asia/Dubai -e KDE_CONTROL_TOKEN=change-me -v debian-kde-config:/config --shm-size=4gb debian-kde
```

BrowserOS Neo is installed in the image and auto-started by an s6 service (`BROWSEROS_NEO_AUTOSTART=1` default). It launches with container-safe flags (`--no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox`) and clears stale singleton locks on reused volumes. Set `-e BROWSEROS_NEO_AUTOSTART=0` to disable. Its MCP server starts with Neo (observed ports 9010/9011/9110/9210 inside container).

To relaunch manually inside the container (e.g., after closing it to test first-run popup):

```powershell
docker exec debian-kde bash -c 'DISPLAY=:1 HOME=/config XDG_CONFIG_HOME=/config/.config XDG_CACHE_HOME=/config/.cache XDG_DATA_HOME=/config/.local/share XDG_RUNTIME_DIR=/config/.XDG DBUS_SESSION_BUS_ADDRESS=$(tr "\0" "\n" < /proc/$(pgrep -u abc plasmashell | head -1)/environ | awk -F= "/^DBUS_SESSION_BUS_ADDRESS=/{print substr(\$0,index(\$0,\$2))}") s6-setuidgid abc /usr/bin/browserclaw --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox >/tmp/browserclaw-autostart.log 2>&1 & disown'
```

## Activate Control + Workflow Recording

The control API starts automatically inside the container via s6 when X11 is ready. Set `KDE_CONTROL_TOKEN` at `docker run` time to enable authenticated control endpoints.

```powershell
# Verify control API is active
$h = @{ Authorization = "Bearer change-me" }
Invoke-RestMethod -Uri http://localhost:8080/health
Invoke-RestMethod -Uri http://localhost:8080/info -Headers $h

# Screenshot with mouse pointer + click target marker
Invoke-RestMethod -Uri "http://localhost:8080/screenshot?pointer=1&mark_x=500&mark_y=300&mark_style=click" -Headers $h

# Click and return a marked screenshot in the same response
$hJson = @{ Authorization = "Bearer change-me"; "Content-Type" = "application/json" }
Invoke-RestMethod -Method Post -Uri http://localhost:8080/click -Headers $hJson -Body '{"x":500,"y":300,"button":"left","screenshot":true}'
```

Workflow artifacts are stored in `/config/workflows/<run_id>/` inside the mounted `debian-kde-config` volume (`run.json`, `events.jsonl`, `shots/`, optional `flow.mp4`).

## Access

- Desktop: http://localhost:3000
- HTTPS desktop: https://localhost:3001
- Control API health: http://localhost:8080/health

## Stop / Remove

```powershell
docker stop debian-kde
docker rm debian-kde
```

## Agent Tool Memory

The image ships `Docs/Tool.md` and installs it at container startup to `/config/agent-memory/Tool.md` (persistent volume). Agents/models should read this file before acting:

```bash
tool-memory
# or
cat /config/agent-memory/Tool.md
```

Because `/config` is mounted as a volume, the memory file persists across container remove/recreate when the same volume is reused.
