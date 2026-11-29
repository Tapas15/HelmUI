# Helm Backend Test Plan

> **Purpose:** Manual and automated verification checklist for backend implementation steps.  
> **Rule:** Mark items ✅ only when executed and verified with evidence (command, response, log, or screenshot reference). Record failures with issue notes.

## How to use

- Run tests after each implementation slice; do not mark complete based on code intent alone.
- Capture evidence in `book-apr.md` for API-level checks and summarize status in `implement.md`.
- Use local dev environment unless a test explicitly requires cloud/staging.
- For destructive or external side-effect tests, use mocks/sandbox accounts first.

## Environment / prerequisites

- [ ] `pnpm install` completed
- [ ] `apps/api/.env` configured (safe local values)
- [ ] DB/Redis/object store running if required by step
- [ ] `pnpm dev:api` or `pnpm dev` running
- [ ] Auth context available (dev scaffold now; real session/OIDC later)

## Step 0 - Backend Installation and Setup

| ID | Test | Method / Command | Expected | Status | Evidence / Notes |
|---|---|---|---|---|---|
| S0-01 | API liveness | `GET /health` | `200`, `{ok:true,service:"helm-api"}` | ✅ | Verified 2026-11-28 |
| S0-02 | v1 liveness | `GET /v1/health` | `200`, versioned ok response | ✅ | Verified 2026-11-28 |
| S0-03 | Readiness scaffold | `GET /v1/ready` | `200`, dependency statuses reported | ✅ | DB/Redis `not_configured` expected until wired |
| S0-04 | Chat config | `GET /api/chat` | `200`, `{configured, model}` | ✅ | Verified without key |
| S0-05 | Chat proxy | `POST /api/chat` with valid key | Stream/response from model; structured errors on failure | [ ] | Needs real `OPENAI_API_KEY` smoke |
| S0-06 | CopilotKit runtime | `ALL /api/copilotkit` | Endpoint responds; 503 when key missing, works with key | [ ] | Needs real key smoke |
| S0-07 | Me scaffold | `GET /v1/me` | `200`, dev user/preferences shape | ✅ | Dev scaffold only |
| S0-08 | Preferences scaffold | `PATCH /v1/me/preferences` | `200`, validated theme update | [ ] | Not persisted yet |
| S0-09 | 404 envelope | `GET /v1/does-not-exist` | `404`, standard error envelope, `x-request-id` | ✅ | Verified 2026-11-28 |
| S0-10 | Request ID | Any request | Response includes `x-request-id`; logs correlate | [ ] | Confirm log correlation |
| S0-11 | Typecheck/build | `pnpm --filter @helm/api typecheck && pnpm --filter @helm/api build` | Both pass | ✅ | Verified 2026-11-28 |

## Step 1 - App Shell / Navigation / Identity

| ID | Test | Method / Command | Expected | Status | Evidence / Notes |
|---|---|---|---|---|---|
| S1-01 | DB-backed auth/session | Authenticated request to `/v1/me` | Real user from DB/session; unauthorized returns 401 envelope | [ ] | Replaces dev scaffold |
| S1-02 | Get me/profile | `GET /v1/me` | User profile, preferences, identity summary as designed | [ ] |  |
| S1-03 | Patch preferences | `PATCH /v1/me/preferences` | Persists theme/preferences; cross-session readback | [ ] |  |
| S1-04 | Agent identity get | `GET /v1/agent/identity` | Persisted identity fields returned | [ ] | Owner impl; Step 6 reuses |
| S1-05 | Agent identity patch | `PATCH /v1/agent/identity` | Persists name/tone/avatar/showChatUpdates | [ ] |  |
| S1-06 | Workspace summary | `GET /v1/workspace/summary` | Counts/badges/active task derived correctly | [ ] |  |
| S1-07 | List threads | `GET /v1/threads` | User-scoped threads, pagination/order | [ ] |  |
| S1-08 | Create thread | `POST /v1/threads` | Creates thread, returns ID/model | [ ] |  |
| S1-09 | Rename thread | `PATCH /v1/threads/:id` | Updates title/name; owner-scoped | [ ] |  |
| S1-10 | Archive thread | `POST /v1/threads/:id/archive` | Archived state persisted/excluded appropriately | [ ] |  |
| S1-11 | List notifications | `GET /v1/notifications` | User-scoped notifications, deep link fields | [ ] |  |
| S1-12 | Read notification | `PATCH /v1/notifications/:id/read` | Marks read; idempotent | [ ] |  |
| S1-13 | Read all notifications | `POST /v1/notifications/read-all` | Marks all unread as read | [ ] |  |
| S1-14 | Frontend shell wiring | UI smoke | `store.tsx` loads shell data from backend; no localStorage source-of-truth for migrated fields | [ ] |  |

## Step 2 - Chat / AI

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S2-01 | Persist thread messages | Messages/cards/tool traces persisted and reloadable | [ ] |  |
| S2-02 | Chat streaming | SSE/WebSocket stream delivers tokens/events in order | [ ] |  |
| S2-03 | Cancel run | `POST /v1/chat/:runId/cancel` stops server-side run | [ ] |  |
| S2-04 | Card hydration | Task/browser/file/artifact/action cards hydrate by ID | [ ] |  |
| S2-05 | Choice selection | Selection persisted and resumes task/agent | [ ] |  |
| S2-06 | Attachments | Upload/attach respects permissions and file model | [ ] |  |
| S2-07 | Computer session | Session endpoints create/return/manage runtime session | [ ] |  |

## Step 3 - Activity / Tasks / Approvals

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S3-01 | Activity feed | Returns action/task/file/browser/system events | [ ] |  |
| S3-02 | Task lifecycle | Create/get/cancel/input/events replay work | [ ] |  |
| S3-03 | Approval approve/deny | Idempotent, audited, hash/expiry checked | [ ] |  |
| S3-04 | Side effects | Approved actions execute only intended external side effect | [ ] |  |

## Step 4 - Ideas

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S4-01 | List ideas | User-scoped ideas with provenance/evidence | [ ] |  |
| S4-02 | Refresh ideas | Async refresh job accepted/completes | [ ] |  |
| S4-03 | Accept idea | Creates linked task and marks accepted | [ ] |  |
| S4-04 | Dismiss idea | Stores dismissal reason/status | [ ] |  |

## Step 5 - Goals

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S5-01 | Goal CRUD | Create/list/update goals with validation | [ ] |  |
| S5-02 | Milestone toggle | Completion timestamps/history tracked | [ ] |  |
| S5-03 | Status transitions | Pause/resume/complete validated; emits activity/notification | [ ] |  |

## Step 6 - Apps / Connections / Memory / Identity

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S6-01 | Connections list | Provider/account/scopes/health/sync exposed | [ ] |  |
| S6-02 | OAuth flow | Start/callback/disconnect works; tokens stored server-side only | [ ] |  |
| S6-03 | Memory CRUD | User-visible, auditable memory operations | [ ] |  |
| S6-04 | Identity reuse | Step 1 identity endpoints reused; no duplicate implementation | [ ] |  |

## Step 7 - Mail

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S7-01 | Mail read/search | Provider-backed normalized mail list/detail/thread | [ ] |  |
| S7-02 | Drafts | Create/update draft through backend | [ ] |  |
| S7-03 | Send via approval | Send creates approval action; direct send blocked | [ ] |  |
| S7-04 | Attachment import | Creates Artifact/File record with permissions | [ ] |  |

## Step 8 - Calendar

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S8-01 | Range/detail | Time-zone aware events returned | [ ] |  |
| S8-02 | Create/update/delete via approval | Provider mutation only after approval | [ ] |  |
| S8-03 | Conflict handling | Conflicts/permissions surfaced clearly | [ ] |  |

## Step 9 - Browser / Agent Computer

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S9-01 | Session lifecycle | List/create/detail/close managed sessions | [ ] |  |
| S9-02 | Stream/control | Viewport/events stream; user takeover/input works | [ ] |  |

## Step 10 - Files / Documents

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S10-01 | File metadata/content | Signed/authorized access to metadata/content/fields | [ ] |  |
| S10-02 | Upload/import | Unified Artifact model; ACL enforced | [ ] |  |
| S10-03 | Fill file | Returns new Artifact; stored in object storage | [ ] |  |

## Step 11 - Agent Tools -> Backend Capability Mapping

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S11-01 | Tool registry | Tools registered with schema validation | [ ] |  |
| S11-02 | Policy gate | Unauthorized/unsafe tool calls blocked | [ ] |  |
| S11-03 | Approval/receipt integration | Side-effect tools create actions/receipts | [ ] |  |

## Step 12 - Cross-Cutting Backend Requirements

| ID | Test | Expected | Status | Evidence / Notes |
|---|---|---|---|---|
| S12-01 | Auth hardening | Session/OIDC/CSRF as applicable; owner scoping enforced | [ ] |  |
| S12-02 | Persistence | localStorage no longer source of truth for migrated domains | [ ] |  |
| S12-03 | Realtime/replay | SSE/WebSocket updates and event replay work | [ ] |  |
| S12-04 | Idempotency/audit | External side effects idempotent and audited | [ ] |  |
| S12-05 | Object storage | Signed URLs, ACL, redaction in logs | [ ] |  |
| S12-06 | Workers/jobs | Background jobs retry/idempotent/observable | [ ] |  |
| S12-07 | Search/indexing | Keyword/semantic search returns scoped results | [ ] |  |
| S12-08 | Observability/rate limits | Metrics/traces/logs present; rate limits enforced | [ ] |  |

## Regression smoke (run after major slices)

- [ ] `/health`, `/v1/health`, `/v1/ready` respond with expected shape
- [ ] Auth required endpoints reject unauthorized requests
- [ ] Owner scoping prevents cross-user access
- [ ] Error envelope includes `code`, `message`, `retryable`, optional `details`
- [ ] `x-request-id` present and logged
- [ ] No secrets/tokens/PII in logs
- [ ] `pnpm --filter @helm/api typecheck` passes
- [ ] `pnpm --filter @helm/api build` passes
