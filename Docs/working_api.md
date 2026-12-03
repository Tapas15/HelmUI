# Helm Working API Reference (`working_api.md`)

> **Purpose:** Single reference for APIs by step: what is implemented, working, verified, and signed off.  
> **Rule:** Update this file whenever API work changes. Mark an API "Working/Verified" only with evidence. Mark "Signed Off" only after your explicit physical sign-off for that step. Keep in sync with `implement.md`, `book-apr.md`, `test.md`, `appprove.md`, and `steps.md`.

## Status legend
- ✅ Working and automated/API verified
- 🧪 Implemented/API verified, awaiting your physical sign-off
- [ ] Planned / not implemented
- ❌ Failed / blocked

## Step 0 - Backend Installation and Setup

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| ✅ | GET | `/health` | Legacy liveness/health | 2026-11-28 smoke verified |
| ✅ | GET | `/v1/health` | v1 liveness | 2026-11-28 smoke verified |
| ✅ | GET | `/v1/ready` | Readiness/dependency status | 2026-11-29 real DB check; returns `database:ok` with Postgres |
| ✅ | GET | `/api/chat` | Chat provider/config status | 2026-11-28 verified; returns configured/model |
| [ ] | POST | `/api/chat` | Chat proxy/tool-call pass-through | Implemented; needs real `OPENAI_API_KEY` smoke |
| [ ] | ALL | `/api/copilotkit` | CopilotKit runtime endpoint | Implemented; needs real `OPENAI_API_KEY` smoke |
| ✅ | ANY | unknown route | 404 error envelope | Standard envelope + `x-request-id` |

## Step 1 - App Shell / Navigation / Identity (✅ signed off 2026-11-29)

> **Sign-off:** User physically verified and explicitly signed off on 2026-11-29. APIs below are signed off/working.

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| ✅ | POST | `/v1/auth/dev-session` | Dev-only session bootstrap | 2026-11-29; sets `helm_session` cookie; signed off |
| ✅ | POST | `/v1/auth/logout` | Logout/invalidate session | 2026-11-29; signed off |
| ✅ | GET | `/v1/me` | Current user/profile/preferences/identity/summary | 2026-11-29; DB-backed session; signed off |
| ✅ | PATCH | `/v1/me/preferences` | Persist preferences/theme | 2026-11-29; signed off |
| ✅ | GET | `/v1/agent/identity` | Get agent identity | 2026-11-29; signed off |
| ✅ | PATCH | `/v1/agent/identity` | Update agent identity | 2026-11-29; signed off |
| ✅ | GET | `/v1/workspace/summary` | Workspace counts/badges/active task | 2026-11-29; signed off |
| ✅ | GET | `/v1/threads?includeArchived=true` | List threads | 2026-11-29; signed off |
| ✅ | POST | `/v1/threads` | Create thread | 2026-11-29; signed off |
| ✅ | PATCH | `/v1/threads/:id` | Rename/update thread | 2026-11-29; signed off |
| ✅ | POST | `/v1/threads/:id/archive` | Archive thread | 2026-11-29; signed off |
| ✅ | GET | `/v1/notifications` | List notifications | 2026-11-29; signed off |
| ✅ | PATCH | `/v1/notifications/:id/read` | Mark notification read | 2026-11-29; signed off |
| ✅ | POST | `/v1/notifications/read-all` | Mark all notifications read | 2026-11-29; signed off |

## Step 2 - Chat / AI (✅ signed off 2026-11-29)

> **Status:** Signed off by user on 2026-11-29 after automated smoke/API checks and physical UI verification. Deferred by plan: real card hydration (Steps 3/9/10), binary upload/object storage/thread attach (Step 10), computer runtime (Step 9).

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| ✅ | GET | `/v1/threads/:id/messages` | Load persisted thread messages/cards | 2026-11-29 `payload_api/step2/test_step2.py` pass; owner-scoped |
| ✅ | POST | `/v1/threads/:id/messages` | Persist message | 2026-11-29 verified; persists role/text/cards/toolTrace |
| ✅ | POST | `/v1/chat/runs` | Create chat run (SSE/JSON fallback) | 2026-11-29 JSON fallback + SSE smoke verified (`run.started,message.delta,message.completed,run.completed`); frontend `streamChatRun` wired |
| ✅ | POST | `/v1/chat/:runId/cancel` | Cancel server-side chat run | 2026-11-29 in-flight SSE cancel verified: `run.cancelled`, run status cancelled, partial assistant message persisted |
| ✅ | GET | `/v1/chat/runs/:runId` | Get chat run status | Implemented/owner-scoped; covered by Step 2 smoke/sign-off |
| ✅ | POST | `/v1/chat/messages/:id/choices` | Choice selection persistence | 2026-11-29 verified; frontend `chooseOption` wired; persists selection + updates card selectedId |
| ✅ | POST | `/v1/files/upload` | Upload attachment metadata stub | 2026-11-29 verified; frontend uploads metadata before chat prompt; binary/object storage deferred to Step 10 |
| ✅ | GET | `/v1/tasks/:id` | Task card hydration | 2026-11-29 501 `not_implemented` contract verified; signed off as stub contract (real hydration Step 3) |
| ✅ | GET | `/v1/browsers/:id` | Browser card hydration | 501 stub contract signed off. 2026-12-03 correction: Step 9 implements real hydration from `browser_sessions`; Step 9 sign-off pending. |
| ✅ | GET | `/v1/files/:id` | File card hydration | 501 stub contract signed off (real hydration Step 10) |
| ✅ | GET | `/v1/artifacts/:id` | Artifact card hydration | 501 stub contract signed off (deferred) |
| ✅ | GET | `/v1/actions/:id` | Action/review card hydration | 501 stub contract signed off (real hydration Step 3) |
| ✅ | GET | `/v1/computer/session` | Computer session get/create (legacy, deprecated) | 2026-11-29 verified stub. 2026-12-03 correction: retained for compatibility; Step 9 uses `/v1/computer/sessions*`. |
| ✅ | POST | `/v1/computer/session` | Computer session create/get (legacy, deprecated) | 2026-11-29 verified stub. 2026-12-03 correction: retained for compatibility; Step 9 uses `/v1/computer/sessions*`. |
| ✅ | POST | `/v1/computer/actions` | Computer session actions (legacy, deprecated) | 2026-11-29 verified queued stub. 2026-12-03 correction: retained for compatibility; Step 9 uses `/v1/computer/sessions/:id/action`. |

## Step 3 - Activity / Tasks / Approvals (✅ closed by user decision 2026-11-29)

> **Status:** Closed for sequencing by explicit user decision. Automated/API smoke 19/19 PASS. P3-01/02/03 physical PASS earlier; P3-04/05/06/07 physical UI redesign/re-verification deferred by user. External mail/calendar side effects intentionally deferred to Steps 7/8; approvals return explicit deferred `outcome_unknown`.

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| ✅ | GET | `/v1/activity` | Activity feed | 2026-11-29 payload smoke PASS; P3-01 physical PASS |
| ✅ | GET | `/v1/actions` | List actions, supports `status` filter | 2026-11-29 payload smoke PASS |
| ✅ | POST | `/v1/actions` | Create action proposal | 2026-11-29 payload smoke PASS; hash+expiry+audit |
| ✅ | GET | `/v1/actions/:id` | Action detail/hydration | 2026-11-29 payload smoke PASS; owner-scoped |
| ✅ | POST | `/v1/actions/:id/approve` | Approve action | 2026-11-29 smoke PASS; idempotent; `outcome_unknown` deferred; P3-02 physical PASS |
| ✅ | POST | `/v1/actions/:id/deny` | Deny action | 2026-11-29 smoke PASS; idempotent/audited; P3-03 physical PASS |
| ✅ | GET | `/v1/actions/:id/audit` | Action audit | 2026-11-29 payload smoke PASS |
| ✅ | GET | `/v1/tasks` | Task list | 2026-11-29 payload smoke PASS |
| ✅ | POST | `/v1/tasks` | Create/delegate task | 2026-11-29 payload smoke PASS; P3-04 physical deferred by user decision |
| ✅ | GET | `/v1/tasks/:id` | Task detail/hydration | 2026-11-29 payload smoke PASS; P3-05 physical deferred by user decision |
| ✅ | GET | `/v1/tasks/:id/events` | Task events replay | 2026-11-29 payload smoke PASS; P3-05 physical deferred by user decision |
| ✅ | POST | `/v1/tasks/:id/input` | Task input | 2026-11-29 payload smoke PASS; P3-06 physical deferred by user decision |
| ✅ | POST | `/v1/tasks/:id/cancel` | Cancel task | 2026-11-29 payload smoke PASS; P3-06 physical deferred by user decision |
| ✅ | GET | `/v1/agent/status` | Agent/worker status | 2026-11-29 smoke PASS; derived from persisted task state; no SSE/worker runtime in Step 3 |
| ✅ | GET | `/v1/workspace/summary` | Workspace summary counts | 2026-11-29 smoke PASS; P3-07 physical deferred by user decision |

## Step 4 - Ideas (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | GET | `/v1/ideas` | List ideas | Plan §4 |
| [ ] | POST | `/v1/ideas/refresh` | Refresh ideas | Plan §4 |
| [ ] | POST | `/v1/ideas/:id/accept` | Accept idea/create task | Plan §4 |
| [ ] | POST | `/v1/ideas/:id/dismiss` | Dismiss idea | Plan §4 |

## Step 5 - Goals (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | GET | `/v1/goals` | List goals | Plan §5 |
| [ ] | POST | `/v1/goals` | Create goal | Plan §5 |
| [ ] | PATCH | `/v1/goals/:id/milestones/:milestoneId` | Toggle milestone | Plan §5 |
| [ ] | PATCH | `/v1/goals/:id` | Update goal/status | Plan §5 |

## Step 6 - Apps / Connections / Memory / Identity (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | GET | `/v1/connections` | List connections | Plan §6 |
| [ ] | POST | `/v1/connections/google/oauth/start` | Start OAuth | Plan §6 |
| [ ] | GET | `/v1/connections/google/oauth/callback` | OAuth callback | Plan §6 |
| [ ] | DELETE | `/v1/connections/:id` | Disconnect | Plan §6 |
| [ ] | GET/POST/PATCH/DELETE | `/v1/memories*` | Memory CRUD | Plan §6 |
| [ ] | GET/PATCH | `/v1/agent/identity` | Identity settings | **Owned by Step 1; Step 6 verifies/reuses only** |

## Step 7 - Mail (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | GET | `/v1/mail` | List/search mail | Plan §7 |
| [ ] | GET | `/v1/mail/:id` | Mail detail | Plan §7 |
| [ ] | GET | `/v1/mail/threads/:threadId` | Mail thread | Plan §7 |
| [ ] | POST/PATCH | `/v1/mail/drafts*` | Draft create/update | Plan §7 |
| [ ] | POST | `/v1/mail/send` or action flow | Send via approval | No direct external send without approval |
| [ ] | POST | `/v1/mail/:id/attachments/:attachmentId/import` | Import attachment | Plan §7 |

## Step 8 - Calendar (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | GET | `/v1/calendar/events` | Range query | Plan §8 |
| [ ] | GET | `/v1/calendar/events/:id` | Event detail | Plan §8 |
| [ ] | POST/PATCH/DELETE | calendar action flow | Create/update/delete via approval | Plan §8 |

## Step 9 - Browser / Agent Computer (✅ completed and physically signed off 2026-12-03)

> User approved Step 9 before Step 4 and physically signed off 2026-12-03. Contract: keep v1 session paths, add DELETE + SSE stream. Legacy Step 2 `/v1/computer/session` and `/v1/computer/actions` kept deprecated.

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| ✅ | GET/POST | `/v1/browser/sessions`, `/v1/computer/sessions` | List/create sessions | Step 9 smoke 2026-12-03 PASS (23/23). |
| ✅ | GET | `/v1/browser/sessions/:id`, `/v1/computer/sessions/:id` | Session detail | Step 9 smoke 2026-12-03 PASS; owner-scope 404 PASS. |
| ✅ | POST | `.../navigate|input|action|control|close` | Session control/actions | 2026-12-03 smoke: browser control take/return, navigate, input click/wait PASS; desktop action(wait, actor=human) PASS. `/close` retained; DELETE covered. |
| [~] | GET | `.../read|observe|screenshot` | Read/screenshot/observe | 2026-12-03 smoke: browser read+screenshot PASS; desktop observe PASS; desktop screenshot not smoke-asserted. |
| ✅ | DELETE | `/v1/browser/sessions/:id`, `/v1/computer/sessions/:id` | Delete/close contract | Step 9 smoke 2026-12-03 PASS; browser second delete idempotent/closed PASS. |
| ✅ | GET | `/v1/browser/sessions/:id/stream`, `/v1/computer/sessions/:id/stream` | SSE session stream | Step 9 smoke 2026-12-03 PASS (200 text/event-stream, snapshot event). |
| ✅ | GET | `/v1/browsers/:id` | Browser card hydration | Step 9 smoke 2026-12-03 PASS. |
| ✅ | GET/POST/POST | `/v1/computer/session`, `/v1/computer/actions` | Legacy Step 2 stub (deprecated) | Kept for compatibility; Step 2 sign-off preserved |

## Step 10 - Files / Documents (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | GET | `/v1/files` | List files | Plan §10 |
| [ ] | GET | `/v1/files/:id` | File metadata | Plan §10 |
| [ ] | GET | `/v1/files/:id/content` | File content/signed access | Plan §10 |
| [ ] | POST | `/v1/files/upload` | Upload | Plan §10 |
| [ ] | POST | `/v1/files/:id/fill` | Fill file/create artifact | Plan §10 |

## Step 11 - Agent Tools -> Backend Capability Mapping (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | Internal/tool registry | n/a | Tool schema validation/policy gate | Plan §11; expose APIs as needed |

## Step 12 - Cross-Cutting Backend Requirements (planned)

| Status | Method | Path | Purpose | Notes / Evidence |
|---|---|---|---|---|
| [ ] | Cross-cutting | n/a | Auth hardening, idempotency, audit, object storage, jobs, search, observability, rate limits | Plan §12 |



