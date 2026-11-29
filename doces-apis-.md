# Helm API Documentation (`doces-apis-.md`)

> **Purpose:** Human-readable API documentation by step. For each API: purpose, where used, payload test result/status, request/response sample, and sign-off state.  
> **Update rule:** After payload/API testing for a step, update this file with tested payloads, pass/fail status, what the API is for, and where it is used (frontend/backend) or `Not used yet`. Keep in sync with `working_api.md`, `payload_api/`, `test.md`, `book-apr.md`, `appprove.md`.

## Status legend
- ✅ Pass (automated/API verified)
- 🧪 Pass (awaiting physical sign-off)
- [ ] Not implemented / not tested
- ❌ Fail / blocked

---

## Step 0 - Backend Installation and Setup

### GET `/health`
- **Purpose:** Legacy liveness/health check.
- **Used in:** Backend route `apps/api/src/routes/health.ts`; smoke checks; ops/load balancer probes.
- **Payload test:** `payload_api/step0/test_step0.py`
- **Status:** ✅ Pass (2026-11-28 smoke)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/health","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"ok":true,"service":"helm-api"}}
```

### GET `/v1/health`
- **Purpose:** v1 liveness/versioned health check.
- **Used in:** Backend route `apps/api/src/routes/health.ts`; smoke checks.
- **Payload test:** `payload_api/step0/test_step0.py`
- **Status:** ✅ Pass (2026-11-28 smoke)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/health","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"ok":true,"service":"helm-api","version":"0.1.0"}}
```

### GET `/v1/ready`
- **Purpose:** Readiness/dependency status (API, DB, Redis config).
- **Used in:** Backend route `apps/api/src/routes/health.ts`; deployment readiness checks.
- **Payload test:** `payload_api/step0/test_step0.py`
- **Status:** ✅ Pass (2026-11-29; real DB check)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/ready","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"ok":true,"checks":{"api":"ok","database":"ok","redis":"configured"}}}
```

### GET `/api/chat`
- **Purpose:** Chat provider/config status (legacy chat endpoint).
- **Used in:** Backend `apps/api/src/routes/chat.ts`; web chat provider detection/fallback paths.
- **Payload test:** `payload_api/step0/test_step0.py`
- **Status:** ✅ Pass (2026-11-28 smoke, no key)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/api/chat","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"configured":false,"model":"gpt-4o-mini"}}
```

### POST `/api/chat`
- **Purpose:** Legacy chat proxy/tool-call pass-through to model provider.
- **Used in:** Backend `apps/api/src/routes/chat.ts`; web chat when provider configured.
- **Payload test:** Not run with real key in this pass.
- **Status:** [ ] Implemented, not payload-tested with real `OPENAI_API_KEY`
- **Request sample:**
```json
{"method":"POST","url":"http://localhost:8787/api/chat","body":{"messages":[{"role":"user","content":"Hello"}]}}
```
- **Expected success shape:** `200` with model message payload; `503` structured error when key missing.

### ALL `/api/copilotkit`
- **Purpose:** CopilotKit runtime endpoint.
- **Used in:** Backend `apps/api/src/app.ts`; CopilotKit web integration when enabled.
- **Payload test:** Not run with real key.
- **Status:** [ ] Implemented, not payload-tested with real `OPENAI_API_KEY`

### ANY unknown route (e.g. GET `/v1/does-not-exist`)
- **Purpose:** Standard 404 error envelope for unknown routes.
- **Used in:** Backend error middleware `apps/api/src/middleware/errors.ts`.
- **Payload test:** `payload_api/step0/test_step0.py`
- **Status:** ✅ Pass (2026-11-29)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/does-not-exist","body":null}
```
- **Success/failure-envelope response sample:**
```json
{"status":404,"body":{"error":{"code":"not_found","message":"Route not found","retryable":false}}}
```

---

## Step 1 - App Shell / Navigation / Identity (✅ signed off 2026-11-29)

> Automated/API payload checks passed 2026-11-29. User physically verified and explicitly signed off on 2026-11-29.

### POST `/v1/auth/dev-session`
- **Purpose:** Dev-only session bootstrap; sets `helm_session` cookie.
- **Used in:** Backend `apps/api/src/routes/auth.ts`; frontend shell bootstrap `apps/web/src/store.tsx`; payload script.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"POST","url":"http://localhost:8787/v1/auth/dev-session","body":{}}
```
- **Success response sample:**
```json
{"status":200,"body":{"ok":true,"expiresAt":"2026-12-29T06:41:48.732Z"}}
```

### POST `/v1/auth/logout`
- **Purpose:** Invalidate current session.
- **Used in:** Backend `apps/api/src/routes/auth.ts`; intended for UI logout flow (not fully wired in UI yet).
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"POST","url":"http://localhost:8787/v1/auth/logout","body":{}}
```
- **Success response sample:**
```json
{"status":200,"body":{"ok":true}}
```

### GET `/v1/me`
- **Purpose:** Return DB-backed current user, preferences, identity, workspace summary.
- **Used in:** Backend `apps/api/src/routes/me.ts`; frontend shell bootstrap `apps/web/src/store.tsx`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/me","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"user":{"id":"usr_local_dev","email":"tapas@example.com","name":"Tapas","avatarUrl":null},"preferences":{"theme":"sand"},"identity":{"name":"Helm","tone":"warm","avatar":"sky","showChatUpdates":true},"summary":{"unreadNotifications":1,"awaitingApprovals":0,"newIdeas":0,"activeTask":null,"threadCount":1}}}
```
- **Unauthorized sample:**
```json
{"status":401,"body":{"error":{"code":"unauthorized","message":"Authentication required","retryable":false}}}
```

### PATCH `/v1/me/preferences`
- **Purpose:** Persist user preferences (theme).
- **Used in:** Backend `apps/api/src/routes/me.ts`; frontend `store.tsx` `setTheme`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"PATCH","url":"http://localhost:8787/v1/me/preferences","body":{"theme":"ocean"}}
```
- **Success response sample:**
```json
{"status":200,"body":{"preferences":{"theme":"ocean"}}}
```

### GET `/v1/agent/identity`
- **Purpose:** Get persisted agent identity.
- **Used in:** Backend `apps/api/src/routes/agent.ts`; frontend shell bootstrap can use via `/v1/me`/identity flow.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/agent/identity","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"identity":{"name":"Helm","tone":"warm","avatar":"sky","showChatUpdates":true}}}
```

### PATCH `/v1/agent/identity`
- **Purpose:** Persist agent identity fields (name/tone/avatar/showChatUpdates).
- **Used in:** Backend `apps/api/src/routes/agent.ts`; frontend `store.tsx` `saveIdentity`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"PATCH","url":"http://localhost:8787/v1/agent/identity","body":{"tone":"concise","avatar":"lilac","showChatUpdates":false}}
```
- **Success response sample:**
```json
{"status":200,"body":{"identity":{"name":"Helm","tone":"concise","avatar":"lilac","showChatUpdates":false}}}
```

### GET `/v1/workspace/summary`
- **Purpose:** Workspace counts/badges/active task for shell.
- **Used in:** Backend `apps/api/src/routes/workspace.ts`; available for shell summary/refresh.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/workspace/summary","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"summary":{"unreadNotifications":0,"awaitingApprovals":0,"newIdeas":0,"activeTask":null,"threadCount":2}}}
```

### GET `/v1/threads?includeArchived=true`
- **Purpose:** List owner-scoped threads.
- **Used in:** Backend `apps/api/src/routes/threads.ts`; frontend shell bootstrap `store.tsx`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/threads?includeArchived=true","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"threads":[{"id":"main","name":"Helm","archived":false,"isMain":true,"createdAt":"2026-11-29T06:33:44.116Z","updatedAt":"2026-11-29T06:33:44.116Z"}]}}
```

### POST `/v1/threads`
- **Purpose:** Create a new thread.
- **Used in:** Backend `apps/api/src/routes/threads.ts`; frontend `store.tsx` `newThread`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"POST","url":"http://localhost:8787/v1/threads","body":{"name":"Payload Test Thread"}}
```
- **Success response sample:**
```json
{"status":201,"body":{"thread":{"id":"thread_88f62d2d02c7432b8985","name":"Payload Test Thread","archived":false,"isMain":false,"createdAt":"2026-11-29T06:41:56.705Z","updatedAt":"2026-11-29T06:41:56.705Z"}}}
```

### PATCH `/v1/threads/:id`
- **Purpose:** Rename/update thread (owner-scoped).
- **Used in:** Backend `apps/api/src/routes/threads.ts`; frontend `store.tsx` `renameThread`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"PATCH","url":"http://localhost:8787/v1/threads/:id","body":{"name":"Payload Renamed"}}
```
- **Success response sample:**
```json
{"status":200,"body":{"thread":{"id":"thread_d2c09604e11b42d7a245","name":"Payload Renamed","archived":false,"isMain":false,"createdAt":"2026-11-29T06:42:03.605Z","updatedAt":"2026-11-29T06:42:03.642Z"}}}
```

### POST `/v1/threads/:id/archive`
- **Purpose:** Archive thread (main thread guarded).
- **Used in:** Backend `apps/api/src/routes/threads.ts`; frontend `store.tsx` `archiveThread`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"POST","url":"http://localhost:8787/v1/threads/:id/archive","body":{}}
```
- **Success response sample:**
```json
{"status":200,"body":{"thread":{"id":"thread_d2c09604e11b42d7a245","name":"Payload Renamed","archived":true,"isMain":false,"createdAt":"2026-11-29T06:42:03.605Z","updatedAt":"2026-11-29T06:42:03.671Z"}}}
```

### GET `/v1/notifications`
- **Purpose:** List owner-scoped notifications.
- **Used in:** Backend `apps/api/src/routes/notifications.ts`; frontend shell bootstrap `store.tsx`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"GET","url":"http://localhost:8787/v1/notifications","body":null}
```
- **Success response sample:**
```json
{"status":200,"body":{"notifications":[{"id":"notif_seed_1","title":"Workspace ready","body":"Step 1 shell data is now backed by the database.","read":false,"taskId":null,"actionId":null,"createdAt":"2026-11-29T06:33:44.137Z"}]}}
```

### PATCH `/v1/notifications/:id/read`
- **Purpose:** Mark one notification read (idempotent).
- **Used in:** Backend `apps/api/src/routes/notifications.ts`; frontend `store.tsx` `markNotificationRead`.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"PATCH","url":"http://localhost:8787/v1/notifications/:id/read","body":{}}
```
- **Success response sample:**
```json
{"status":200,"body":{"notification":{"id":"notif_seed_1","title":"Workspace ready","body":"Step 1 shell data is now backed by the database.","read":true,"taskId":null,"actionId":null,"createdAt":"2026-11-29T06:33:44.137Z"}}}
```

### POST `/v1/notifications/read-all`
- **Purpose:** Mark all unread notifications read (idempotent).
- **Used in:** Backend `apps/api/src/routes/notifications.ts`; frontend can wire to notifications UI action.
- **Payload test:** `payload_api/step1/test_step1.py`
- **Status:** ✅ Pass (signed off 2026-11-29)
- **Request:**
```json
{"method":"POST","url":"http://localhost:8787/v1/notifications/read-all","body":{}}
```
- **Success response sample:**
```json
{"status":200,"body":{"ok":true,"updated":0}}
```

---

## Step 2 - Chat / AI (planned)

| Status | Method | Path | Purpose | Used in | Payload test |
|---|---|---|---|---|---|
| [ ] | POST | `/v1/chat` | Persisted chat/thread message send | Not used yet | `payload_api/step2/test_step2.py` placeholder |
| [ ] | GET | `/v1/threads/:id/messages` | Load persisted messages/cards | Not used yet | placeholder |
| [ ] | POST | `/v1/threads/:id/messages` | Persist message | Not used yet | placeholder |
| [ ] | POST | `/v1/chat/:runId/cancel` | Cancel server-side run | Not used yet | placeholder |
| [ ] | GET | `/v1/tasks/:id` | Task card hydration | Not used yet | placeholder |
| [ ] | GET | `/v1/browsers/:id` | Browser card hydration | Not used yet | placeholder |
| [ ] | GET | `/v1/files/:id` | File card hydration | Not used yet | placeholder |
| [ ] | GET | `/v1/artifacts/:id` | Artifact card hydration | Not used yet | placeholder |
| [ ] | GET | `/v1/actions/:id` | Action/review card hydration | Not used yet | placeholder |
| [ ] | POST | `/v1/tasks/:id/input` | Choice selection/task input | Not used yet | placeholder |
| [ ] | POST | `/v1/files/upload` | Upload attachment | Not used yet | placeholder |
| [ ] | POST | `/v1/threads/:id/attachments` | Attach file to thread | Not used yet | placeholder |
| [ ] | GET/POST | `/v1/computer/session` | Computer session create/get | Not used yet | placeholder |
| [ ] | POST | `/v1/computer/actions` | Computer session actions | Not used yet | placeholder |

## Steps 3-12 (planned)

> For Steps 3-12, create detailed per-API sections when implementation starts, following the same format: purpose, used in frontend/backend or not used yet, payload script, request JSON, success/fail response sample, status. Planned endpoints are tracked in `working_api.md`.
