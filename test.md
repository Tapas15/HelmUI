# Helm Backend Test Plan

> **Purpose:** Manual and automated verification checklist for backend implementation steps.  
> **Rule:** Mark items ✅ only when executed and verified with evidence (command, response, log, or screenshot reference). Record failures with issue notes.

## How to use

- Run tests after each implementation slice; do not mark complete based on code intent alone.
- Capture evidence in `book-apr.md` for API-level checks and summarize status in `implement.md`.
- Physical/manual UI sign-off is tracked in `appprove.md`.
- Use local dev environment unless a test explicitly requires cloud/staging.
- For destructive or external side-effect tests, use mocks/sandbox accounts first.

## Immediate testing workflow (after implementation)

> **Boundary:** `steps.md` = implementation steps. `test.md` = verification/test execution only. `appprove.md` = physical/manual app verification for the user.

Follow immediately after each implementation slice, before marking anything ✅:

1. **Static checks** - `pnpm --filter @helm/api typecheck`, `build`, and relevant web checks.
2. **Apply DB/migrations and restart API** - confirm `/v1/ready` reports real DB ok.
3. **Happy-path smoke** - test new/changed endpoints with valid auth/session.
4. **Negative/security checks** - 401, owner-scope denial, 400 validation, 404 envelope.
5. **Frontend smoke** - if UI wired, verify backend-backed behavior; record physical checks in `appprove.md`.
6. **Record evidence/status** - update `test.md`, `book-apr.md`, `implement.md`, `appprove.md`.
7. **Regression smoke** - run regression section before declaring step complete.

## Environment / prerequisites

- [x] `pnpm install` completed
- [x] `apps/api/.env` configured (safe local values)
- [x] DB running (Postgres via docker-compose)
- [x] API built/run for smoke
- [x] Auth context available (dev session)

## Step 0 - Backend Installation and Setup

| ID | Test | Method / Command | Expected | Status | Evidence / Notes |
|---|---|---|---|---|---|
| S0-01 | API liveness | `GET /health` | `200`, `{ok:true,service:"helm-api"}` | ✅ | Verified 2026-11-28 |
| S0-02 | v1 liveness | `GET /v1/health` | `200`, versioned ok response | ✅ | Verified 2026-11-28 |
| S0-03 | Readiness scaffold | `GET /v1/ready` | `200`, dependency statuses reported | ✅ | 2026-11-29: real DB check, `database:ok` |
| S0-04 | Chat config | `GET /api/chat` | `200`, `{configured, model}` | ✅ | Verified without key |
| S0-05 | Chat proxy | `POST /api/chat` with valid key | Stream/response from model; structured errors on failure | [ ] | Needs real `OPENAI_API_KEY` smoke |
| S0-06 | CopilotKit runtime | `ALL /api/copilotkit` | Endpoint responds; 503 when key missing, works with key | [ ] | Needs real key smoke |
| S0-07 | Me scaffold | `GET /v1/me` | `200`, dev user/preferences shape | ✅ | 2026-11-29: DB-backed session payload |
| S0-08 | Preferences scaffold | `PATCH /v1/me/preferences` | `200`, validated theme update | ✅ | 2026-11-29: persisted to DB |
| S0-09 | 404 envelope | `GET /v1/does-not-exist` | `404`, standard error envelope, `x-request-id` | ✅ | Rechecked 2026-11-29 |
| S0-10 | Request ID | Any request | Response includes `x-request-id`; logs correlate | ✅ | 2026-11-29: error responses include `x-request-id` |
| S0-11 | Typecheck/build | `pnpm --filter @helm/api typecheck && pnpm --filter @helm/api build` | Both pass | ✅ | Reverified 2026-11-29 |

## Step 1 - App Shell / Navigation / Identity

| ID | Test | Method / Command | Expected | Status | Evidence / Notes |
|---|---|---|---|---|---|
| S1-01 | DB-backed auth/session | Authenticated request to `/v1/me` | Real user from DB/session; unauthorized returns 401 envelope | ✅ | 2026-11-29 dev session + 401 unauthenticated |
| S1-02 | Get me/profile | `GET /v1/me` | User profile, preferences, identity summary as designed | ✅ | 2026-11-29 payload verified |
| S1-03 | Patch preferences | `PATCH /v1/me/preferences` | Persists theme/preferences; cross-session readback | ✅ | 2026-11-29 theme `ocean` persisted |
| S1-04 | Agent identity get | `GET /v1/agent/identity` | Persisted identity fields returned | ✅ | 2026-11-29 verified |
| S1-05 | Agent identity patch | `PATCH /v1/agent/identity` | Persists name/tone/avatar/showChatUpdates | ✅ | 2026-11-29 persisted |
| S1-06 | Workspace summary | `GET /v1/workspace/summary` | Counts/badges/active task derived correctly | ✅ | 2026-11-29 verified |
| S1-07 | List threads | `GET /v1/threads` | User-scoped threads, pagination/order | ✅ | 2026-11-29 verified |
| S1-08 | Create thread | `POST /v1/threads` | Creates thread, returns ID/model | ✅ | 2026-11-29 verified |
| S1-09 | Rename thread | `PATCH /v1/threads/:id` | Updates title/name; owner-scoped | ✅ | 2026-11-29 verified |
| S1-10 | Archive thread | `POST /v1/threads/:id/archive` | Archived state persisted/excluded appropriately | ✅ | 2026-11-29 verified; main guarded |
| S1-11 | List notifications | `GET /v1/notifications` | User-scoped notifications, deep link fields | ✅ | 2026-11-29 verified |
| S1-12 | Read notification | `PATCH /v1/notifications/:id/read` | Marks read; idempotent | ✅ | 2026-11-29 verified |
| S1-13 | Read all notifications | `POST /v1/notifications/read-all` | Marks all unread as read | ✅ | 2026-11-29 verified |
| S1-14 | Frontend shell wiring | UI smoke | `store.tsx` loads shell data from backend; no localStorage source-of-truth for migrated fields | ✅ | 2026-11-29: user physically verified/sign-off in `appprove.md` P1-P7 |
| S1-15 | Logout/session invalidation | `POST /v1/auth/logout` | Session removed; subsequent auth request 401 | ✅ | 2026-11-29 verified |
| S1-16 | Cross-user owner scope | Second user cannot read other user's notification/thread data | 404/not found, no data leak | ✅ | 2026-11-29 seeded second user; read other notification returned 404 |


## Step 2 - Chat / AI

> **Advance test plan (filled 2026-11-29):** Tests below are the Step 2 verification targets to execute before Step 2 sign-off. Status/evidence updated as executed.

| ID | Test | Method / Command | Expected | Status | Evidence / Notes |
|---|---|---|---|---|---|
| S2-01 | Persist thread messages | POST/GET /v1/threads/:id/messages via payload_api/step2/test_step2.py | Owner-scoped messages/cards/tool traces persisted and reloadable | ✅ | 2026-11-29: payload smoke PASS; frontend loads persisted messages; user physical sign-off PASS. |
| S2-02 | Chat streaming | POST /v1/chat/runs with Accept: text/event-stream smoke script | SSE emits ordered run/message events | ✅ | 2026-11-29: SSE smoke PASS; observed 
un.started,message.delta,message.completed,run.completed; cancel path observed 
un.cancelled. Frontend streamChatRun wired. Browser/manual sign-off pending. |
| S2-03 | Cancel run | Start in-flight SSE run then POST /v1/chat/:runId/cancel | Server-side run cancelled; terminal event/status persisted | ✅ | 2026-11-29: in-flight smoke PASS. Run 
un_880f1b5ae01248f98a1f returned status:cancelled, stream ended 
un.cancelled, assistant partial text persisted. |
| S2-04 | Card hydration contracts | GET /v1/tasks/:id (and same contract for browsers/files/artifacts/actions) | Explicit 501 
ot_implemented until domain services exist | [~] | 2026-11-29: /v1/tasks/:id payload smoke returned 501 contract. Other endpoints same stub pattern; real hydration deferred Steps 3/9/10. |
| S2-05 | Choice selection | POST /v1/chat/messages/:id/choices | Selection persisted; message card selectedId updated; owner-scoped | ✅ | 2026-11-29: payload smoke PASS; frontend chooseOption wired; user physical sign-off PASS. |
| S2-06 | Attachments upload stub | POST /v1/files/upload + frontend attach flow | Metadata upload recorded; permission/size/type policy enforced as implemented | ✅ | 2026-11-29: metadata stub payload PASS; frontend wired; user physical sign-off PASS. Binary/object storage + thread attach deferred Step 10. |
| S2-07 | Computer session endpoints | GET/POST /v1/computer/session, POST /v1/computer/actions | Owner-scoped session create/get/action stub with explicit deferred runtime | ✅ | 2026-11-29: payload smoke PASS; user physical sign-off PASS. Real computer runtime/UI deferred Step 9. |
| S2-08 | API/web static checks | pnpm --filter @helm/api typecheck/build, pnpm --filter @helm/web typecheck | All pass | ✅ | 2026-11-29: API typecheck/build PASS; web typecheck PASS. |
| S2-09 | Step 2 payload smoke script | python payload_api/step2/test_step2.py --base-url http://localhost:8787 | All implemented checks pass | ✅ | 2026-11-29: 10/10 PASS. |

## Regression smoke (run after major slices)

- [x] `/health`, `/v1/health`, `/v1/ready` respond with expected shape
- [x] Auth required endpoints reject unauthorized requests
- [x] Owner scoping prevents cross-user access (Step 1 notification case)
- [x] Error envelope includes `code`, `message`, `retryable`, optional `details`
- [x] `x-request-id` present and logged
- [ ] No secrets/tokens/PII in logs (spot-check only)
- [x] `pnpm --filter @helm/api typecheck` passes
- [x] `pnpm --filter @helm/api build` passes





