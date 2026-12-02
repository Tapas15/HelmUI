# Runtime tweaks / known fixes

## KDE "not authorised to execute" / Plasma desktop workspace prompt

**Symptoms**
- KDE/Plasma shows an authorization prompt like "not authorised to execute this file" or Plasma desktop workspace execution error.
- Sometimes appears with `Unable to make the service VLC media player executable, aborting execution. No such file or directory.`

**Observed cause (this project)**
- A stale KDE autostart entry reappeared at `/config/.config/autostart/autostart.desktop` with:
  - `Exec=bash /config/.config/openbox/autostart`
  - `X-KDE-AutostartScript=true`
- KDE session restore tried to reopen a previously opened workflow `flow.mp4` (`/config/.config/session/dolphin_dolphin_dolphin`), triggering VLC. The `vlc` player package was not installed (only VLC libs/plugins were present), causing the VLC executable error.

**Manual fix (running container)**
```bash
# Disable bad KDE autostart entry
docker exec debian-kde bash -lc "mv /config/.config/autostart/autostart.desktop /config/.config/autostart/autostart.desktop.bak2 || true"

# Prevent KDE session restore from reopening old apps
docker exec debian-kde bash -lc "mkdir -p /config/.config && printf '[General]\nloginMode=emptySession\n' > /config/.config/ksmserverrc; rm -f /config/.config/session/*"

# Install VLC player if you want MP4 playback in desktop
docker exec debian-kde bash -lc "apt-get update && apt-get install -y --no-install-recommends vlc"
```

Then refresh the web desktop or restart the container:

```bash
docker restart debian-kde
```

## Docker image prevention (implemented in Dockerfile)

To prevent recurrence on fresh/rebuilt containers, the image now includes:

- `vlc` package install in `debian-kde.Dockerfile`.
- `/custom-cont-init.d/99-fix-kde-session` (linuxserver `custom-cont-init.d` hook) which on startup:
  - disables `/config/.config/autostart/autostart.desktop` if present,
  - sets KDE session restore to `loginMode=emptySession`,
  - clears `/config/.config/session/*`,
  - ensures `/config/.config` ownership for `abc:abc`.

## BrowserOS Neo auto-install and MCP

**What was added**
- `debian-kde.Dockerfile` installs BrowserOS Neo deb (`BROWSEROS_NEO_DEB_URL`, default official CDN) during image build.
- `debian/s6-services/browseros-neo` is installed as `/custom-services.d/browseros-neo`; it waits for X11 and launches `browserclaw --no-sandbox` as `abc` unless `BROWSEROS_NEO_AUTOSTART=0`.

**MCP behavior**
- Neo bundles its MCP server; when Neo starts, MCP ports are exposed inside container (observed 9010/9011/9110/9210, MCP endpoint `http://127.0.0.1:9010/mcp`).
- For host access, publish ports explicitly, e.g. `-p 9010:9010` (only if needed).

**Caveats**
- First-run Neo terms/onboarding may appear on a clean `/config` volume; MCP may be limited until initial setup is completed.
- Use `--no-sandbox` in this containerized desktop environment.
- Pin `BROWSEROS_NEO_DEB_URL` or add checksum verification for reproducible builds.

Observed live usage: ~627 MiB RAM while idle/light load; Docker host reported ~11.6 GB / 8 CPUs with no container cap and `--shm-size=1gb`.

Recommended allocation for smooth KDE + Selkies + browser + workflow recording:
- **8 GB RAM** and **4 CPUs** to Docker/WSL2 (practical baseline)
- Keep `--shm-size=1gb`
