# Roadmap / Reference

This file holds project details moved out of `README.md`.

## What's in this image

- **Base**: `lscr.io/linuxserver/webtop:debian-kde`
- **Desktop access**: Selkies web UI on ports `3000` (HTTP) / `3001` (HTTPS)
- **Control API**: Python HTTP API on port `8080` for desktop automation
- **Utilities**: `curl`, `git`, `wget`, `nano`, `python3`, `xdotool`, `scrot`

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `PUID` / `PGID` | linuxserver user/group IDs for `/config` ownership | image default |
| `TZ` | Container timezone | image default |
| `KDE_CONTROL_TOKEN` | Bearer token for control API (also accepts `SANDBAR_TOKEN`) | unset (control endpoints return 403) |
| `CONTROL_PORT` | Control API listen port inside container | `8080` |
| `DISPLAY` | X11 display used by control API | `:1` |

## Control API

All endpoints except `/health` require:

```http
Authorization: Bearer <KDE_CONTROL_TOKEN>
```

See [`Docs/Tool.md`](Docs/Tool.md) for the full tool/API list and smoke test results.

### Read endpoints (GET)

| Endpoint | Description |
|---|---|
| `/health` | Liveness check, no auth required |
| `/info` | Display, resolution, capabilities |
| `/observe` | Resolution + mouse position + active window |
| `/screenshot` | PNG screenshot as base64 JSON (`{ "image": "...", "format": "png" }`) |
| `/mouse` | Current mouse coordinates |
| `/windows` | Visible windows (id, name, pid) |
| `/window/active` | Active window details |
| `/clipboard` | Clipboard text |

### Action endpoints (POST, JSON body)

| Endpoint | Body | Description |
|---|---|---|
| `/click` | `{ "x": 100, "y": 200, "button": "left\|right\|middle\|double" }` | Move and click |
| `/move` | `{ "x": 100, "y": 200 }` | Move mouse |
| `/drag` | `{ "from_x": 1, "from_y": 2, "to_x": 3, "to_y": 4, "button": "left" }` | Drag |
| `/type` | `{ "text": "hello" }` | Type text via xdotool |
| `/key` | `{ "key": "Return" }` | Send key/chord (`A-Za-z0-9_+`) |
| `/scroll` | `{ "x": 100, "y": 200, "direction": "up\|down\|left\|right", "amount": 1 }` | Scroll |
| `/window/focus` | `{ "id": "..." }` or `{ "name": "..." }` | Focus window |
| `/launch` | `{ "command": "firefox" }` | Launch command in background |
| `/clipboard` | `{ "text": "..." }` | Set clipboard |
| `/bash` | `{ "command": "ls -la", "timeout": 30 }` | Run shell command; returns stdout/stderr/exit_code |
| `/wait` | `{ "seconds": 1.5 }` | Sleep up to 30s |

### Example

```powershell
$token = "change-me"
$h = @{ Authorization = "Bearer $token" }

# Screenshot
Invoke-RestMethod -Uri http://localhost:8080/screenshot -Headers $h

# Click
Invoke-RestMethod -Method Post -Uri http://localhost:8080/click -Headers $h `
  -ContentType "application/json" -Body '{"x":500,"y":300,"button":"left"}'

# Run command in desktop session
Invoke-RestMethod -Method Post -Uri http://localhost:8080/bash -Headers $h `
  -ContentType "application/json" -Body '{"command":"pwd","timeout":10}'
```

## Project layout

```text
.
├── debian-kde.Dockerfile      # Image definition
├── debian/
│   ├── control-api.py         # HTTP control API served on :8080
│   └── s6-services/
│       └── control-api        # s6 service script; waits for X11 then starts API
├── Docs/
│   └── Tool.md                # Control API tool/capability reference
├── README.md
└── Roadmap.md
```

## Notes

- The control API starts after X11 (`:1`) is ready, managed by linuxserver/s6-overlay.
- `/config` is persisted as a volume; it holds desktop/user state.
- `--shm-size=1gb` is recommended for browser/desktop stability.
- The Dockerfile copies `debian/control-api.py` and `debian/s6-services/control-api` at build time; keep those paths intact when building.
