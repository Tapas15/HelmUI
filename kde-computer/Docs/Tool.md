# Debian KDE Control API Tools

This document describes the control interface for the `debian-kde` container.

## Summary

- **KDE control capabilities** (reported by `GET /info`): **18**
- **KDE HTTP API endpoints implemented**: **27** (1 health + 10 GET + 16 POST)
- **Kilo agent tools available in this chat environment**: **28** (separate from KDE capabilities)

## Access

- **Desktop UI**: `http://localhost:3000/` (Selkies/webtop)
- **Control API**: `http://localhost:8080`
- **Auth**: `Authorization: Bearer <KDE_CONTROL_TOKEN>` for all endpoints except `/health`
- **Env vars**: `KDE_CONTROL_TOKEN` or `SANDBAR_TOKEN` enables auth; `CONTROL_PORT` (default `8080`); `DISPLAY` (default `:1`)

---

## KDE Control Capabilities (18)

These are the capabilities returned by `GET /info`. They represent what the KDE desktop control API can do.

| # | Capability | Endpoint(s) | Method | What it does |
|---:|---|---|---|---|
| 1 | `screenshot` | `/screenshot` | GET | Captures desktop PNG as base64; supports `pointer=1` and click-target markers via `mark_x,mark_y,mark_style`. |
| 2 | `click` | `/click` | POST | Moves mouse to `x,y` and clicks (`left/right/middle/double`). |
| 3 | `type` | `/type` | POST | Types text into the focused desktop element via `xdotool type`. |
| 4 | `key` | `/key` | POST | Sends a key/chord via `xdotool key` (regex `^[A-Za-z0-9_+\-]+$`). |
| 5 | `scroll` | `/scroll` | POST | Moves to `x,y` and scrolls `up/down/left/right` by `amount`. |
| 6 | `bash` | `/bash` | POST | Runs a shell command in the container with timeout; returns stdout/stderr/exit code. |
| 7 | `mouse` | `/mouse` | GET | Returns current mouse X/Y coordinates. |
| 8 | `move` | `/move` | POST | Moves mouse pointer to `x,y`. |
| 9 | `drag` | `/drag` | POST | Drags from `from_x,from_y` to `to_x,to_y` with selected button. |
| 10 | `windows` | `/windows` | GET | Lists visible windows with id, name, and pid. |
| 11 | `active_window` | `/window/active` | GET | Returns active window id, name, pid, and geometry. |
| 12 | `focus_window` | `/window/focus` | POST | Focuses a window by `id` or `name`. |
| 13 | `launch` | `/launch` | POST | Launches a command in background (`nohup bash -lc ...`). |
| 14 | `clipboard` | `/clipboard` | GET/POST | Reads clipboard text or sets clipboard text. |
| 15 | `wait` | `/wait` | POST | Sleeps for `seconds` (clamped to 0..30). |
| 16 | `wait_for` | `/wait_for` | POST | Polls deterministic conditions (active window name/id, screen hash change) until matched or timeout. |
| 17 | `observe` | `/observe` | GET | Returns deterministic snapshot: display, resolution, mouse, active window. |
| 18 | `workflow` | `/workflow/*`, `/workflows*` | GET/POST | Records deterministic visual workflows: action log, step screenshots, optional ffmpeg video, and artifacts. |

## agent-desktop Capability Details

| Endpoint | Method | Notes |
|---|---|---|
| /agent-desktop/status?mode=auto\|session\|fresh | GET | agent-desktop status JSON. uto tries desktop session env then falls back to fresh dbus-run-session. |
| /agent-desktop/list-apps?mode=auto | GET | List accessibility apps. |
| /agent-desktop/list-windows?mode=auto&app=<name> | GET | List windows (optionally by app). |
| /agent-desktop/snapshot?mode=auto&app=<name>&interactive=1&compact=1&window_id=<id> | GET | Semantic UI tree with refs (@eN) for deterministic actions. |
| /agent-desktop/cmd | POST | Run agent-desktop CLI args. Body: { "args": ["click","@e5"], "mode":"auto", "timeout":45 }. |

Recommended loop: snapshot -> act on ref (click/type/fill/press/...) -> snapshot/wait verify. On STALE_REF/NOT_FOUND/AMBIGUOUS_TARGET/accessibility denied, fall back to KDE coord/click/type/bash/wait_for tools, then re-snapshot.

## Workflow Capability Details (7 endpoints)

The `workflow` capability provides deterministic visual flow recording.

| # | Endpoint | Method | Purpose |
|---:|---|---|---|
| 1 | `/workflow/start` | POST | Start recording. Body: `{"name":"...","video":true,"fps":10}`. Creates `/config/workflows/<id>/` with `run.json`, `events.jsonl`, `shots/`, optional `flow.mp4`. |
| 2 | `/workflow/step` | POST | Add manual checkpoint. Body: `{"label":"...","note":"..."}`. Captures screenshot/state. |
| 3 | `/workflow/stop` | POST | Stop/finalize recording. Finalizes ffmpeg video, writes run metadata. |
| 4 | `/workflow/status` | GET | Current recording status (active/id/seq/video state). |
| 5 | `/workflows` | GET | List recorded workflow runs. |
| 6 | `/workflows/<id>` | GET | Get run metadata and recorded events. |
| 7 | `/workflows/<id>/artifact/<path>` | GET | Download artifact (`run.json`, `events.jsonl`, `shots/*`, `flow.mp4`, `ffmpeg.log`). |

**What workflow records**
- **Action events**: timestamp, endpoint, ok/error, duration, sanitized request/response, mouse, active window, resolution, click/move/drag marks.
- **Visual snapshots**: after-action screenshots with pointer/click-target markers in `shots/`.
- **Optional continuous video**: ffmpeg x11grab `flow.mp4` for full-session visual replay.
- **Deterministic sync**: use `wait_for` (window name/id, screen hash change) instead of fixed sleeps.

## KDE HTTP API Endpoints (27)

| Endpoint | Method | Auth | Description |
|---|---|---:|---|
| `/health` | GET | No | Liveness check, returns `{"status":"ok"}`. |
| `/info` | GET | Yes | Display, resolution, capability list. |
| `/observe` | GET | Yes | Snapshot: display, resolution, mouse, active window. |
| `/screenshot` | GET | Yes | Base64 PNG screenshot. Supports `?pointer=1` and optional `mark_x,mark_y,mark_style=click|move|drag`. |
| `/mouse` | GET | Yes | Current mouse coordinates. |
| `/windows` | GET | Yes | Visible windows. |
| `/window/active` | GET | Yes | Active window details. |
| `/clipboard` | GET | Yes | Read clipboard text. |
| `/workflow/status` | GET | Yes | Active workflow recording status. |
| `/workflows` | GET | Yes | List recorded workflows. |
| `/workflows/<id>` | GET | Yes | Workflow metadata and events. |
| `/workflows/<id>/artifact/<path>` | GET | Yes | Download workflow artifact (screenshot/video/jsonl/log). |
| `/click` | POST | Yes | Click at coordinates. |
| `/move` | POST | Yes | Move mouse. |
| `/drag` | POST | Yes | Drag mouse. |
| `/type` | POST | Yes | Type text. |
| `/key` | POST | Yes | Send key/chord. |
| `/scroll` | POST | Yes | Scroll. |
| `/window/focus` | POST | Yes | Focus window by id/name. |
| `/launch` | POST | Yes | Launch background command. |
| `/clipboard` | POST | Yes | Set clipboard text. |
| `/bash` | POST | Yes | Run shell command. |
| `/wait` | POST | Yes | Wait/sleep. |
| `/wait_for` | POST | Yes | Wait for deterministic condition (window name/id or screen hash change). |
| `/workflow/start` | POST | Yes | Start workflow recording; optional `video:true`, `fps`. |
| `/workflow/step` | POST | Yes | Add manual step/checkpoint with screenshot. |
| `/workflow/stop` | POST | Yes | Stop workflow recording and finalize artifacts. |

> Note: `/clipboard` appears once as capability but has GET and POST endpoints. Workflow recording stores artifacts under `/config/workflows/<id>/` (`run.json`, `events.jsonl`, `shots/`, optional `flow.mp4`).

## KDE API Request Examples

```powershell
$token = "change-me"
$h = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }

# Observe
Invoke-RestMethod -Uri http://localhost:8080/observe -Headers @{ Authorization = "Bearer $token" }

# Click
Invoke-RestMethod -Method Post -Uri http://localhost:8080/click -Headers $h -Body '{"x":500,"y":300,"button":"left"}'

# Bash
Invoke-RestMethod -Method Post -Uri http://localhost:8080/bash -Headers $h -Body '{"command":"echo ok","timeout":10}'
```



