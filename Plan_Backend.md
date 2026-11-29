# Frontend Elements -> Expected Backend Connections (plan)

## Scope inspected
- UI/screens: `apps/web/src/App.tsx`, `apps/web/src/Chat.tsx`, `apps/web/src/Screens.tsx`, `apps/web/src/AgentScreens.tsx`, `apps/web/src/Details.tsx`, `apps/web/src/ui.tsx`
- State/actions: `apps/web/src/store.tsx`
- Domain models: `apps/web/src/types.ts`
- AI/tooling: `apps/web/src/ai.ts`, `apps/web/src/agent.ts`
- Sample/mock data: `apps/web/src/mockData.ts`
- Existing API surface: `apps/api/src/routes/chat.ts` (`GET/POST /api/chat` only)

## Current reality
Most UI is local/demo state persisted in `localStorage` (`helm:workspace`, `helm:agent`, `helm:threads`, `helm:theme`). Only AI chat has a real backend path today. Everything below is the expected backend connection plan.

## 0. Backend installation and setup

- **Trigger:** Before any §1+ work, follow [`steps.md`](steps.md) for prerequisites, install, env, local infra, run, and verification.
- **Exit gate:** API runs and `/health` passes; before §1, DB/migrations, real readiness checks, and DB-backed auth/owner-scope are wired.

## 1. App shell / navigation / identity

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Sidebar brand / topbar identity (`App.tsx`) | Opens appearance/theme; shows agent name/status/avatar. | `GET /api/me`, `GET /api/agent/identity`, `PATCH /api/agent/identity` | Persist `agent.identity` (name, tone, avatar, showChatUpdates). Status should derive from active task/worker. |
| Appearance picker (theme presets) | Local `helm:theme`, `data-theme`. | `GET/PATCH /api/users/me/preferences` (optional) | Theme can stay local-first; sync to account for cross-device consistency. |
| Main nav sections (`chat/activity/ideas/goals/apps`) + counts | Local filters/counts. | `GET /api/workspace/summary` | Return unread notifications, awaiting approvals, new ideas, active task badge counts. |
| Side chats list/create/rename/archive (`menuOpen`, threads) | Local thread state. | `GET/POST /api/threads`, `PATCH /api/threads/:id`, `POST /api/threads/:id/archive` | Thread model already exists (`Thread`). Main thread may be special/fixed. |
| Bell / Notifications sheet | Reads local notifications; mark read. | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` | Support deep links to `taskId`, `actionId`. |
| Toasts | Local UI feedback. | No dedicated API | Driven by mutation responses/events. |

## 2. Chat / AI

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Chat message send (`Chat.tsx`, `store.sendMessage`) | Uses `detectProvider()`; OpenAI path calls `/api/chat`; Claude artifact path uses `window.claude`; fallback scripted. | Keep `POST /api/chat`, add `POST /api/threads/:id/messages`, `GET /api/threads/:id/messages` | Persist user/assistant messages, cards, tool traces, citations. Stream via SSE/WebSocket. |
| Stop reply | Aborts client request. | `POST /api/chat/:runId/cancel` | Needed for server-side agent runs. |
| Suggestion chips / starter prompts | Static/client-side prompts. | `GET /api/agent/suggestions?threadId=` (optional) | Can be generated from workspace signals. |
| AI tool cards: task/browser/file/artifact/choices/review | Rendered from local message cards. | `GET /api/tasks/:id`, `GET /api/browsers/:id`, `GET /api/files/:id`, `GET /api/artifacts/:id`, `GET /api/actions/:id` | Card payloads should be IDs + hydrate on demand. |
| Choice panel selection | Local `chooseOption`. | `POST /api/tasks/:id/input` or `POST /api/chat/messages/:id/choices` | Record selected option, resume task/agent. |
| Review card approve/deny | `store.decideAction` mutates local workspace. | `POST /api/actions/:id/approve`, `POST /api/actions/:id/deny`, `GET /api/actions/:id` | Must be idempotent, audited, hash/expiry checked. |
| File attachment picker in composer | Picks existing local files only. | `GET /api/files?attachable=true`, `POST /api/files/upload`, `POST /api/threads/:id/attachments` | Support upload, mail attachment import, and permission checks. |
| Computer pill / “Open computer” | Opens `detail: computer` mock browser session. | `GET /api/computer/session`, `POST /api/computer/session`, `POST /api/computer/actions` | Backed by managed browser/runtime; stream screenshots/DOM/events. |

## 3. Activity / tasks / approvals

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Activity screen (`Screens.tsx`) | Shows pending actions and recent activity from local workspace. | `GET /api/activity`, `GET /api/actions?status=awaiting_review` | Activity should include action/task/file/browser/system events. |
| Action review detail (`Details.tsx`, type `review`) | Approve/deny mutates local events/mail/activity. | `POST /api/actions/:id/approve|deny`, `GET /api/actions/:id/audit` | Execute real side effects: Gmail send, Calendar create/update/delete. |
| Task detail (`Details.tsx`, type `task`) | Shows plan, evidence, result, artifact, question suggestions. | `GET /api/tasks/:id`, `GET /api/tasks/:id/events`, `POST /api/tasks/:id/input`, `POST /api/tasks/:id/cancel` | Task should be agent-run record; stream status/events. |
| Delegate task sheet | Creates local task record + artifact. | `POST /api/tasks` | Input: prompt, kind, goalId, milestoneId. Returns task ID; worker executes async. |
| Agent status banner | Derived from active task. | `GET /api/agent/status` or SSE `/api/events` | Real-time worker state: idle/running/waiting approval/input/error. |

## 4. Ideas

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Ideas list | Local `agent.ideas`. | `GET /api/ideas` | Generated from mail/calendar/files/web/goals signals. |
| Refresh ideas button | Toast only. | `POST /api/ideas/refresh` | Async job; return accepted job or new ideas. |
| Start idea | Creates local task and marks idea accepted. | `POST /api/ideas/:id/accept` | Creates task, links `taskId`, records provenance/evidence. |
| Dismiss idea | Local status update. | `POST /api/ideas/:id/dismiss` | Store dismissal reason for ranking feedback. |

## 5. Goals

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Goal list/create | Local `agent.goals`. | `GET/POST /api/goals` | Goal: title, description, category, status, milestones. |
| Milestone toggle | Local toggle. | `PATCH /api/goals/:id/milestones/:milestoneId` | Track completion timestamps/history. |
| Pause/Resume/Complete | Local status. | `PATCH /api/goals/:id` | Status transitions validated; emit activity/notification. |

## 6. Apps / Connections / Memory / Identity

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Connection list (`AppsScreen`) | Displays local `workspace.connections`. | `GET /api/connections` | Show provider, account, scopes/capabilities, health, last sync. |
| Connect Google (implied) | Sample/unconfigured states only. | `POST /api/connections/google/oauth/start`, `GET /api/connections/google/oauth/callback`, `DELETE /api/connections/:id` | Store tokens securely server-side; expose capability flags. |
| Agent computer/browser connection | Sample connected. | `GET/POST /api/computer/session`, `GET /api/computer/capabilities` | Managed sandbox/browser session. |
| Agent identity settings (name/tone/avatar/showChatUpdates) | Local `saveIdentity`. | `GET/PATCH /api/agent/identity` | Affects prompt/instructions and notification behavior. |
| Memory add/edit/forget | Local `agent.memories`. | `GET/POST/PATCH/DELETE /api/memories` | Memory should be user-visible, auditable, and included in agent context with consent/rules. |

## 7. Mail

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Mail list/tabs/search (`MailScreen`) | Filters local `workspace.mail`. | `GET /api/mail?label=&q=&page=` | Backed by Gmail/Outlook provider; normalize Mail model. |
| Open mail detail | Local detail sheet. | `GET /api/mail/:id`, `GET /api/mail/threads/:threadId` | Include body HTML/text, attachments metadata, read state. |
| Reply / draft email | Opens compose; save draft local only. | `POST /api/mail/drafts`, `PATCH /api/mail/drafts/:id`, `POST /api/mail/send` (should create action, not direct send) | Sending must go through approval action. |
| Import attachment | Creates local file copy. | `POST /api/mail/:id/attachments/:attachmentId/import` | Returns Artifact/File record; store in file service. |
| Read/unread, labels | Not fully implemented. | `PATCH /api/mail/:id` | Support read/unread/archive/label updates if exposed. |

## 8. Calendar

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Calendar day strip / agenda | Local events filtered by date. | `GET /api/calendar/events?from=&to=&calendarId=` | Time zone aware; include calendar list/colors. |
| Event detail | Local sheet. | `GET /api/calendar/events/:id` | Include attendees, conferencing, recurrence metadata. |
| Create/update/delete event | Creates ActionProposal; approve mutates local. | `POST /api/calendar/actions` or tool-created `ActionProposal`, then `POST /api/actions/:id/approve` | Backend executes provider call on approval; handle conflicts/permissions. |
| Draft event form | Local fields. | Optional `POST /api/calendar/drafts` | Useful for agent-prepared drafts; not required if action payload sufficient. |

## 9. Browser / Agent computer

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Browser sessions list/create (`BrowserScreen`) | Local `createBrowser`, URL normalize only. | `GET/POST /api/browsers`, `DELETE /api/browsers/:id` | Session should launch managed browser/sandbox. |
| Browser detail / take control | Mock preview. | `GET /api/browsers/:id`, `GET /api/browsers/:id/stream` (WebSocket/SSE), `POST /api/browsers/:id/control` | Stream viewport/screenshots; allow user takeover/input. |
| Open in chat card | Uses browserId. | `GET /api/browsers/:id` | For agent evidence/citations. |

## 10. Files / Documents

| Frontend element | Current behavior | Expected backend/API | Data / notes |
|---|---|---|---|
| Files list | Local artifacts. | `GET /api/files` | Metadata, thumbnails, source, permissions. |
| File detail | Local preview URL/fields. | `GET /api/files/:id`, `GET /api/files/:id/content`, `GET /api/files/:id/fields` | PDF viewer/content signed URL; parse form fields. |
| Fill file / save filled copy | Local copy with field values. | `POST /api/files/:id/fill` | Returns new Artifact; store output in object storage. |
| Attachments in chat/email | Local IDs. | `POST /api/files/upload`, `POST /api/files/import` | Unified Artifact model for uploads, mail attachments, generated docs. |

## 11. Agent tools -> backend capability mapping

| Agent tool (`agent.ts`) | Current execution | Expected backend service |
|---|---|---|
| `read_email` | Reads local workspace mail | Mail service: `GET /api/mail/:id` |
| `search_email` | Local filter | Search/index: `GET /api/mail?q=` |
| `draft_email` | Creates local `ActionProposal` + review card | Action service + mail draft provider; no direct send |
| `propose_event` | Creates local calendar action | Action service + calendar provider |
| `create_goal` | Local state | Goals service |
| `track_website` | Local monitor | Monitor/scheduler service + browser/fetch worker |
| `remember` | Local memory | Memory service with user controls |
| `open_screen` | Client navigation | Client-only; may log telemetry |

## 12. Cross-cutting backend requirements

- **Auth/session**: user identity, device sessions, OAuth connections, CSRF for web.
- **Persistence**: replace `localStorage` with DB entities for workspace, threads/messages, tasks/events, actions, goals, monitors, ideas, memories, files, notifications.
- **Real-time updates**: SSE/WebSocket for chat streaming, task progress, monitor checks, action execution, browser session.
- **Action safety**: approvals for external side effects; idempotency keys; action hash/expiry; audit log.
- **File storage**: object storage + signed URLs; PDF parsing/filling service.
- **Job/worker system**: background task execution, monitors, idea refresh, mail/calendar sync.
- **Search/indexing**: mail/file/message/task semantic and keyword search.
- **Permissions & privacy**: per-connection scopes, memory visibility, attachment/file ACL, redaction in logs.
- **Observability**: audit trail, tool-call logs, error reporting, rate limits.

## Suggested implementation order

1. **Foundation**: auth, DB schema, `/api/me`, preferences, workspace summary.
2. **Chat persistence + agent runs**: threads/messages, streaming chat, task/event model.
3. **Actions/approvals**: action service, audit, approve/deny execution pipeline.
4. **Connections**: Google OAuth, mail/calendar sync, normalized providers.
5. **Files/browser/monitors**: object storage, PDF fill, managed browser, scheduled monitor worker.
6. **Ideas/memory/personalization**: idea ranking, memory CRUD, user feedback loop.
