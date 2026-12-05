# Helm Backend API Evidence Log (book-apr.md)

> **Role:** API-level verification/evidence log only. `implement.md` is the single source of truth for rules, memory, progress, and current status. Read `implement.md` first; update this file only with endpoint evidence (status, verification date, notes/issues).

## API Status Log

| Step | Method | Path | Purpose | Status | Verified | Notes |
|---|---|---|---|---|---|---|
| 0 | GET | `/health` | Legacy liveness/health | Working | Yes (2026-11-28) | Returns `{"ok":true,"service":"helm-api"}`. |
| 0 | GET | `/v1/health` | v1 liveness | Working | Yes (2026-11-28) | Returns `{"ok":true,"service":"helm-api","version":"0.1.0"}`. |
| 0 | GET | `/v1/ready` | Readiness/dependency status | Working (scaffold) | Yes (2026-11-28) | Returns `api:ok`, `database:not_configured`, `redis:not_configured` until wired. |
| 0 | GET | `/api/chat` | Chat provider/config status | Working | Yes (2026-11-28) | Returns `{"configured":false,"model":"gpt-4o-mini"}` without key. |
| 0 | POST | `/api/chat` | Chat proxy/tool-call pass-through | Implemented, not smoke-tested with key | Partial | Requires `OPENAI_API_KEY` for real model call; returns structured 503 when missing. |
| 0 | ALL | `/api/copilotkit` | CopilotKit runtime endpoint | Implemented, not smoke-tested with key | Partial | Returns 503 when `OPENAI_API_KEY` missing. |
| 0 | GET | `/v1/me` | Current user/preferences scaffold | Working (scaffold) | Yes (2026-11-28) | Returns local dev user `usr_local_dev` and default theme. |
| 0 | PATCH | `/v1/me/preferences` | Preferences update scaffold | Implemented, not smoke-tested | Partial | Accepts `theme`; not persisted to DB yet. |
| 0 | ANY | unknown route | 404 error envelope | Working | Yes (2026-11-28) | `404 {"error":{"code":"not_found","message":"Route not found","retryable":false}}` with `x-request-id`. |
| 1 | POST | `/v1/auth/dev-session` | Dev-only session bootstrap | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/auth/logout` | Logout/invalidate session | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/me` | Current user/profile/preferences/identity/summary | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/me/preferences` | Persist preferences/theme | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/agent/identity` | Get agent identity | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/agent/identity` | Update agent identity | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/workspace/summary` | Workspace counts/badges/active task | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/threads` | List threads | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/threads` | Create thread | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/threads/:id` | Rename/update thread | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/threads/:id/archive` | Archive thread | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | GET | `/v1/notifications` | List notifications | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | PATCH | `/v1/notifications/:id/read` | Mark notification read | Working | Yes (2026-11-29) | Signed off Step 1. |
| 1 | POST | `/v1/notifications/read-all` | Mark all notifications read | Working | Yes (2026-11-29) | Signed off Step 1. |
| 2 | GET | `/v1/threads/:id/messages` | Load persisted thread messages | Working | Yes (2026-11-29) | Payload smoke + user physical sign-off. |
| 2 | POST | `/v1/threads/:id/messages` | Persist thread message | Working | Yes (2026-11-29) | Persists message/cards/toolTrace; signed off. |
| 2 | POST | `/v1/chat/runs` | Create chat run (SSE/JSON) | Working | Yes (2026-11-29) | SSE/JSON smoke + user physical sign-off. |
| 2 | POST | `/v1/chat/:runId/cancel` | Cancel chat run | Working | Yes (2026-11-29) | In-flight cancel smoke + user physical sign-off. |
| 2 | GET | `/v1/chat/runs/:runId` | Read chat run | Working | Yes (2026-11-29) | Owner-scoped; Step 2 sign-off. |
| 2 | POST | `/v1/chat/messages/:id/choices` | Persist choice selection | Working | Yes (2026-11-29) | Payload smoke + user physical sign-off. |
| 2 | POST | `/v1/files/upload` | Upload attachment metadata stub | Working (metadata stub) | Yes (2026-11-29) | Payload smoke + user physical sign-off; binary/object storage deferred to Step 10. |
| 2 | GET | `/v1/computer/session` | Get latest computer session | Working (stub, deprecated) | Yes (2026-11-29) | Smoke + user physical sign-off. 2026-12-03 correction: legacy Step 2 stub retained for compatibility; Step 9 desktop sessions use `/v1/computer/sessions*`. |
| 2 | POST | `/v1/computer/session` | Create computer session | Working (stub, deprecated) | Yes (2026-11-29) | Smoke + user physical sign-off. 2026-12-03 correction: legacy Step 2 stub retained for compatibility; Step 9 desktop sessions use `/v1/computer/sessions*`. |
| 2 | POST | `/v1/computer/actions` | Queue computer action | Working (stub, deprecated) | Yes (2026-11-29) | Smoke + user physical sign-off. 2026-12-03 correction: legacy Step 2 stub retained for compatibility; Step 9 desktop sessions use `/v1/computer/sessions/:id/action`. |
| 2 | GET | `/v1/tasks/:id` | Task hydration stub | Working (501 contract) | Yes (2026-11-29) | Contract smoke + user physical sign-off; real hydration deferred to Step 3. |
| 2 | GET | `/v1/browsers/:id` | Browser hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off. 2026-12-03 correction: Step 9 now implements real `/v1/browsers/:id` hydration from `browser_sessions`; Step 9 verification/sign-off pending. |
| 2 | GET | `/v1/files/:id` | File hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; real hydration deferred to Step 10. |
| 2 | GET | `/v1/artifacts/:id` | Artifact hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; deferred. |
| 2 | GET | `/v1/actions/:id` | Action hydration stub | Working (501 contract) | Yes (2026-11-29) | Stub contract signed off; real hydration implemented in Step 3. |

## Step 3 - Activity / Tasks / Approvals (✅ closed by user decision 2026-11-29)

| Method | Path | Status | Evidence | Notes |
|---|---|---|---|---|
| GET | `/v1/activity` | ✅ Automated verified | `payload_api/step3/test_step3.py` 19/19 PASS | P3-01 physical PASS. |
| GET/POST | `/v1/actions`, `/v1/actions?status=awaiting_review` | ✅ Automated verified | Step 3 payload smoke PASS | Create/list/awaiting filter; hash+expiry+audit. |
| GET | `/v1/actions/:id` | ✅ Automated verified | Step 3 payload smoke PASS | Owner-scoped detail. |
| POST | `/v1/actions/:id/approve` | ✅ Automated verified | Step 3 payload smoke PASS | P3-02 physical PASS; deferred `outcome_unknown` for Steps 7/8. |
| POST | `/v1/actions/:id/deny` | ✅ Automated verified | Step 3 payload smoke PASS | P3-03 physical PASS; idempotent/audited. |
| GET | `/v1/actions/:id/audit` | ✅ Automated verified | Step 3 payload smoke PASS | Ordered audit trail. |
| GET/POST | `/v1/tasks` | ✅ Automated verified | Step 3 payload smoke 19/19 PASS | P3-04 physical UI re-verification deferred by explicit user decision. |
| GET | `/v1/tasks/:id` | ✅ Automated verified | Step 3 payload smoke PASS | P3-05 physical deferred by user decision. |
| GET | `/v1/tasks/:id/events` | ✅ Automated verified | Step 3 payload smoke PASS | P3-05 physical deferred by user decision. |
| POST | `/v1/tasks/:id/input` | ✅ Automated verified | Step 3 payload smoke PASS | P3-06 physical deferred by user decision. |
| POST | `/v1/tasks/:id/cancel` | ✅ Automated verified | Step 3 payload smoke PASS | P3-06 physical deferred by user decision. |
| GET | `/v1/workspace/summary` | ✅ Automated verified | Step 3 payload smoke PASS | P3-07 physical deferred by user decision. |
| GET | `/v1/agent/status` | ✅ Automated verified | Step 3 payload smoke 19/19 PASS | Derived from persisted task state; no SSE/worker runtime in Step 3. |

**Step 3 close note:** Closed for sequencing by explicit user decision on 2026-11-29; P3-04/05/06/07 UI redesign/re-verification deferred.

## Step Evidence

### Step 0 - Backend Installation and Setup
- **Verified:** 2026-11-28 (dev server smoke test).
- **Evidence:**
  - `pnpm --filter @helm/api typecheck` pass
  - `pnpm --filter @helm/api build` pass
  - Smoke: `/health`, `/v1/health`, `/v1/ready`, `/api/chat`, `/v1/me`, unknown 404
- **Key files:** `apps/api/src/app.ts`, `index.ts`, `config/env.ts`, `lib/logger.ts`, `middleware/request-id.ts`, `middleware/errors.ts`, `middleware/auth.ts`, `routes/health.ts`, `routes/chat.ts`, `routes/me.ts`, `types/express.d.ts`, `apps/api/.env.example`.
- **Known issues / pending verification:**
  - DB/Redis connections and real readiness checks
  - Real session/OIDC auth and owner scoping from DB
  - Persistent preferences/identity
  - Idempotency storage, audit/event DB persistence
  - Real OpenAI/CopilotKit runtime verification with API key

## Step 9 - Browser / Agent Computer (✅ completed and physically signed off 2026-12-03)

> **Sign-off:** User approved Step 9 before Step 4 and physically signed off 2026-12-03. Desktop/computer runtime kept as-is. Legacy Step 2 computer stubs kept deprecated, not removed. Contract: keep v1 session paths; add DELETE + SSE stream.

| Method | Path | Status | Evidence | Notes |
|---|---|---|---|---|
| GET/POST | /v1/browser/sessions | [~] Implemented, verification pending | code audit 2026-12-03 | Owner-scoped browser sessions; live worker-dependent behavior requires env/runtime. |
| GET | /v1/browser/sessions/:id | [~] Implemented, verification pending | code audit 2026-12-03 | Owner-scoped detail. |
| POST | /v1/browser/sessions/:id/navigate|input|control|close | [~] Implemented, verification pending | code audit 2026-12-03 | Existing contract kept. |
| GET | /v1/browser/sessions/:id/read|screenshot | [~] Implemented, verification pending | code audit 2026-12-03 | Worker-dependent. |
| DELETE | /v1/browser/sessions/:id | [ ] Planned in this pass |  | Contract gap to close. |
| GET | /v1/browser/sessions/:id/stream | [ ] Planned in this pass |  | SSE contract gap to close. |
| GET/POST | /v1/computer/sessions | [~] Implemented, verification pending | code audit 2026-12-03 | Desktop/BrowserOS Neo mode; runtime kept as-is. |
| GET | /v1/computer/sessions/:id | [~] Implemented, verification pending | code audit 2026-12-03 | Owner-scoped detail. |
| POST | /v1/computer/sessions/:id/action|control|close | [~] Implemented, verification pending | code audit 2026-12-03 | Existing contract kept. |
| GET | /v1/computer/sessions/:id/observe|screenshot | [~] Implemented, verification pending | code audit 2026-12-03 | KDE/control dependent. |
| DELETE | /v1/computer/sessions/:id | [ ] Planned in this pass |  | Contract gap to close. |
| GET | /v1/computer/sessions/:id/stream | [ ] Planned in this pass |  | SSE contract gap to close. |
| GET | /v1/browsers/:id | [~] Implemented, verification pending | code audit 2026-12-03 | Real hydration from rowser_sessions; replaces Step 2 501 stub behavior. |
| GET/POST | /v1/computer/session + POST /v1/computer/actions | ✅ Legacy stub retained (deprecated) | Step 2 smoke 2026-11-29 | Kept for compatibility; not Step 9 target contract. |
## Step 6 — Connections (Composio connector layer, Connections only) (2026-12-05, in progress)

**Goal (active):** Apps screen shows Helm-supported connections and users can connect/disconnect Gmail + Google Calendar via Composio. Persist normalized Helm connection records (owner-scoped). No Step 7/8 mail/calendar data APIs/sync/send/event CRUD in this step.

**Contracts (implemented):** `GET /v1/connections/catalog?query=`, `GET /v1/connections`, `POST /v1/connections/:provider/start`, `GET /v1/connections/:provider/callback?state=...`, `DELETE /v1/connections/:id`.

| ID | Check | Result | Evidence |
|---|---|---|---|
| C6-SCHEMA | connections schema/migration | PASS | `0004_step6_connections.sql` + `connection_auth_states`/`connections` schema added; migration applied after BOM fix in `_journal.json` and migration SQL. |
| C6-CATALOG | catalog list/search | PASS | 2026-12-05 smoke (`http://localhost:8791`): catalog returns 3 items including `google-gmail`, `google-calendar`, `computer`. |
| C6-LIST | connections list owner-scoped | [~] | 2026-12-05 smoke: GET `/v1/connections` 200 with `connections` array shape. Two-user owner-scope negative pending. |
| C6-START | connect start (Composio) | [~] | 2026-12-05 smoke (no Composio auth-config env): POST `/v1/connections/google-gmail/start` -> 503 `{"error":{"code":"composio_not_configured",...}}` (explicit, no crash). Live redirect pending real Composio env. |
| C6-CALLBACK | callback finalize/state validation | [~] | 2026-12-05 manual negative: GET `/v1/connections/google-gmail/callback?state=bogus` -> 400 `invalid_state`. Live Composio success callback/record finalize pending real env. |
| C6-DISCONNECT | disconnect/delete | [~] | 2026-12-05 smoke: DELETE `/v1/connections/conn_does_not_exist` -> 404. Owned-row delete/idempotent pending. |
| C6-UI | Apps UI wired to backend | [~] | `apps/web/src/AgentScreens.tsx` Apps screen now loads catalog + connections and uses real Connect/Disconnect/start callback handling; web typecheck PASS. Physical sign-off pending. |
| C6-BUILD | Static checks | PASS | 2026-12-05: `pnpm --filter @helm/web typecheck` PASS; `pnpm --filter @helm/api typecheck` PASS; `pnpm --filter @helm/api build` PASS. |
| C6-SMOKE | Step 6 payload smoke | PASS | 2026-12-05: `python payload_api/step6/test_step6.py --base-url http://localhost:8791` => 7 PASS, 0 FAIL, 0 SKIP. |
