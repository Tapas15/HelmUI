# Debian KDE Control API Tools

This document describes the control interface for the `debian-kde` container.

## Summary

- **KDE control capabilities** (reported by `GET /info`): **18**
- **KDE HTTP API endpoints implemented**: **27** (1 health + 10 GET + 16 POST)
- **BrowserOS Neo MCP tools available in KDE container**: **25** (separate MCP server, when Neo is running)
- **Kilo agent tools available in this chat environment**: **28** (separate from KDE/Neo capabilities)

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

## Workflow Capability Details (7 endpoints)

The `workflow` capability provides BrowserOS-like deterministic visual flow recording.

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

## BrowserOS Neo MCP Tools (25)

BrowserOS Neo (installed in the KDE container as `browserclaw`) exposes its own MCP server when Neo is running. I verified by connecting to `http://127.0.0.1:9010/mcp`, initializing a session, and calling `tools/list`.

- **MCP endpoint**: `http://127.0.0.1:9010/mcp` (Neo runtime/config in `/config/.browserclaw/runtime.json`)
- **Server info observed**: `browseros-neo` v0.0.93, protocol `2025-11-25`
- **Ports observed when Neo running**: 9010, 9011, 9110, 9210

| # | Tool | What it does |
|---:|---|---|
| 1 | `tabs` | List/open/close/select tabs and manage tab work context. |
| 2 | `tab_groups` | Manage tab groups for task/session organization. |
| 3 | `history` | Query browser history. |
| 4 | `credentials` | Access/use stored credentials where allowed by Neo/browser policy. |
| 5 | `payment_cards` | Access/use stored payment cards where allowed by Neo/browser policy. |
| 6 | `navigate` | Navigate a tab to a URL and wait for settled page state. |
| 7 | `snapshot` | Capture accessibility-tree snapshot with element refs for actions. |
| 8 | `diff` | Show page/snapshot changes since last snapshot/diff. |
| 9 | `act` | Perform UI actions by ref (click/type/fill/etc.), with settled diff readback. |
| 10 | `download` | Download files/linked resources through the browser. |
| 11 | `upload` | Upload local files into page inputs. |
| 12 | `read` | Extract page content as markdown/text/links. |
| 13 | `read_output` | Read large/previous tool output artifacts. |
| 14 | `grep` | Search page/snapshot content without full dump. |
| 15 | `screenshot` | Capture visual screenshot of page/tab. |
| 16 | `pdf` | Save page as PDF. |
| 17 | `wait` | Wait for text/selector/condition. |
| 18 | `windows` | List/manage browser windows. |
| 19 | `evaluate_in_page` | Run script in page context when explicitly needed (page can observe it). |
| 20 | `run` | Run async JS against Neo `browser` SDK; preferred for multi-step compose/observe/act flows. |
| 21 | `name_session` | Name/label the agent session for cockpit/tab grouping. |
| 22 | `save_skill` | Save a reusable Neo skill/helper flow. |
| 23 | `mark_skill_run` | Mark skill run outcome/usage. |
| 24 | `request_human_help` | Request human assistance when blocked. |
| 25 | `await_human_help` | Wait for human assistance response. |

> These are Neo browser MCP tools, not KDE control API capabilities and not Kilo chat tools. Use them through Neo's MCP endpoint when BrowserOS Neo is running.

---

## Kilo Agent Tools (28)

These are tools available to the Kilo agent in this chat session. They are **not** KDE desktop capabilities; they are used to inspect/edit files, run commands, manage tasks, and interact with services like the KDE control API.

| # | Tool | What it does |
|---:|---|---|
| 1 | `agent_manager` | Inspect/manage Agent Manager sessions: list, prompt, stop, move, answer; can also start Agent Manager sessions when explicitly requested. |
| 2 | `agent_manager_models` | Searches available models and reasoning variants for Agent Manager or task subagents. |
| 3 | `background_process` | Starts/monitors/manages long-running background processes (`start`, `monitor`, `list`, `status`, `logs`, `stop`, `restart`). |
| 4 | `bash` | Executes shell commands in the local workspace environment. |
| 5 | `board_post` | Posts structured coordination messages to the shared task board. |
| 6 | `board_read` | Reads shared task board messages/history. |
| 7 | `cancel_wakeup` | Lists or cancels scheduled wakeups for this session. |
| 8 | `chart` | Renders Chart.js data visualizations. |
| 9 | `cron_create` | Creates recurring or one-shot scheduled cron/wakeup tasks. |
| 10 | `cron_delete` | Deletes a scheduled cron task by id. |
| 11 | `cron_list` | Lists scheduled cron tasks for the session. |
| 12 | `edit` | Performs exact string replacements in existing files. |
| 13 | `glob` | Finds files by glob pattern. |
| 14 | `goal` | Starts or resumes a session goal. |
| 15 | `goal_report` | Reports an active goal as complete or blocked. |
| 16 | `grep` | Searches file contents with regex or plain text. |
| 17 | `kilo_local_recall` | Searches or reads past local project sessions/worktrees. |
| 18 | `open_plan` | Opens a saved plan in the client document viewer. |
| 19 | `question` | Asks the user structured questions and collects answers. |
| 20 | `read` | Reads files/directories from the local filesystem. |
| 21 | `schedule_wakeup` | Schedules a one-time future wakeup for this session. |
| 22 | `skill` | Loads a specialized skill's instructions. |
| 23 | `suggest` | Suggests a local code review action after implementation work. |
| 24 | `task` | Launches specialized subagents for complex/multistep work. |
| 25 | `todowrite` | Creates/updates structured todo lists for the session. |
| 26 | `webfetch` | Fetches and converts web page content. |
| 27 | `websearch` | Performs real-time web search. |
| 28 | `write` | Writes/overwrites files on the local filesystem. |

## Smoke Test Result

Checked against running container `debian-kde` on 2026-12-01.

| Endpoint | Result |
|---|---|
| `GET /health` | PASS |
| `GET /info` | PASS |
| `GET /observe` | PASS |
| `GET /screenshot` | PASS |
| `GET /mouse` | PASS |
| `GET /windows` | PASS |
| `GET /window/active` | PASS |
| `GET /clipboard` | PASS |
| `POST /clipboard` | PASS |
| `POST /bash` | PASS |
| `POST /wait` | PASS |
| `POST /move` | PASS |
| `POST /click` | PASS |
| `POST /key` | PASS |
| `POST /type` | PASS |
| `POST /scroll` | PASS |
| `POST /drag` | PASS |
| `POST /launch` | PASS |
| `POST /window/focus` | PASS |



