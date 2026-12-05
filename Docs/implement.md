# Helm Backend Implementation Reference

> **Assistant rule:** On every new session, read `implement.md`, `book-apr.md`, `steps.md`, and `test.md` first. Then report: "I remember everything" and summarize current step/status from these files. Always update `implement.md` and `book-apr.md` when work changes. Mark items ✅ only when completed and verified.
> **Strict pre-work rule:** Before doing anything, read `implement.md` first and follow its rules/doc roles/step flow. Never jump into implementation by yourself. Do not create code, schema, migrations, routes, tests, or tracker updates for a step before the required step documents are prepared and the work is aligned to the current approved step.
> **Session-start command:** When user says "read implement.md", read `implement.md`, `book-apr.md`, `test.md`, and `Plan_Backend.md`; follow session-start rule: report "I remember everything", summarize current backend status, and tell the next step from `Plan_Backend.md` to execute, referencing `steps.md` for step-wise implementation details, `test.md` for verification checks, and `implement.md` for what is finished.
> **Rules lock:** Treat all rules in `implement.md` as read-only by default. Never change/add/remove/reword rules automatically. Only modify rules when I explicitly ask you to change rules; otherwise follow them exactly as written.
> **Plan source:** `Plan_Backend.md` (repo root) is the original backend implementation plan/order of execution. **Never change anything inside `Plan_Backend.md` unless the user explicitly says ok.** `implement.md` tracks progress/status/memory; `book-apr.md` tracks API-level status/verification; `steps.md` contains step-wise implementation details; `test.md` contains test/checklist cases for implemented work.

## What the assistant must remember
- **Document roles:** `Plan_Backend.md` = original plan (read-only unless user explicitly approves changes). `steps.md` = detailed step-wise implementation guide (how to build; no test-case duplication). `test.md` = verification/test authority (immediate workflow + test cases; no feature implementation details). `implement.md` = single source of truth for rules, memory, status, finished/achieved work. `book-apr.md` = API-level verification/evidence log only (no duplicated rules/status checklists). `appprove.md` = physical/manual app verification record for the user (what was tested by assistant, what user should physically verify/sign off). `working_api.md` = stepwise API reference: implemented/working/verified APIs by step, including upcoming planned APIs and sign-off status. `payload_api/` = stepwise Python API payload/smoke scripts for sign-off verification (`step0`..`step12`); scripts must be updated as APIs are implemented. `doces-apis-.md` = stepwise API documentation: for each API include purpose, used-in (frontend/backend or not used yet), payload test, request/response JSON sample, and pass/fail/sign-off status.
- **`doces-apis-.md` order/preservation rule:** Maintain `doces-apis-.md` in strict execution order from Step 0 to Step 12. For each step, add/update that step's section in place as work progresses; never delete, rewrite, or modify already implemented/signed-off API entries from previous steps except to append an explicit dated correction note approved by the user. Keep future step sections as planned placeholders until implemented.
- **Change-approval rule:** Before modifying, deleting, or adding anything outside the normal planned step execution updates (especially previously implemented/signed-off tracker entries, Plan/contract behavior, or destructive file changes), ask the user for confirmation and record the decision in `implement.md` when relevant.
- **Rules lock (mandatory):** Treat all rules in `implement.md` as read-only by default. Never change, add, remove, or reword rules automatically. Only modify rules when the user explicitly asks to change rules; otherwise follow them exactly as written.
- **Strict pre-work rule (mandatory):** Before doing anything, read `implement.md` and follow it. Never start implementing by yourself or jump ahead. For any step, first read relevant plan/trackers, then update `steps.md` and fill advance `test.md` targets for that step, then implement only that step. If implementation has already started out of order, stop and ask before continuing.
- **Progress reporting rule:** After completing automated checks, report results and current status to the user. If stopped in the middle, clearly tell the user what is done, what remains next, and any blockers/decisions needed.
- **Step execution rule (strict):** Follow `Plan_Backend.md` order one step at a time. For the current step: write/refresh detailed implementation checklist in `steps.md`; fill advance verification targets in `test.md` before/during implementation; implement; run checks; update `test.md` evidence/status; update `appprove.md` with assistant-executed checks (A*) and user physical verification items (P*); update `book-apr.md`, `working_api.md`, `doces-apis-.md`, `payload_api/stepX`. Do not mark step ✅ until evidence exists and you give explicit physical sign-off.
- **Step close rule:** When everything for a step is implemented, verified with evidence, and you give explicit physical sign-off, immediately update/close that step as ✅ in `implement.md`, `steps.md`, `test.md`, `book-apr.md`, `working_api.md`, `appprove.md`, and `doces-apis-.md` as part of the same completion flow. Format closed steps in `implement.md` like Step 1: heading `## ✅ Step N - ... (Plan_Backend.md §N)`, then `**Completed:**` (scope + sign-off date), `**Verified YYYY-MM-DD:**` (evidence), `**Deferred by plan (not Step N blockers):**` when applicable, and a flat `- ✅ ...` checklist of delivered APIs/capabilities. Do not leave signed-off steps with `[~]`, pending-before-✅, or stale blocker text.
- **Test/appprove boundary:** `test.md` = test cases/verification evidence (S* IDs). `appprove.md` = assistant-executed checks and physical sign-off checklist; assistant checks are recorded as checks/evidence, physical UI confirmation remains yours.
  - **Current execution status:**
  - **Step 0:** ✅ completed/verified.
  - **Step 1:** ✅ completed and physically signed off (2026-11-29).
  - **Step 2:** ✅ completed and physically signed off (2026-11-29). Deferred by plan (not blockers): real card hydration (Steps 3/9/10), binary/object storage + thread attach (Step 10). Computer runtime/UI: Step 9 implementation pass in progress (user-approved order deviation 2026-12-03); legacy Step 2 computer stubs kept deprecated until Step 9 sign-off.
  - **Step 3:** ✅ closed by user decision (2026-11-29). Backend/API/smoke verified; P3-01/02/03 physically passed earlier; P3-04/05/06/07 physical UI redesign/re-verification explicitly deferred by user ("redesign activity steps later, move to next step"). Do not treat deferred UI re-verification as complete.
  - **Step 9:** ✅ completed and physically signed off (2026-12-03). Contract decisions (user-approved): v1 session paths kept; DELETE+SSE added for browser/computer sessions; legacy Step 2 computer stubs kept deprecated/not removed; desktop/computer runtime kept as-is.
  - **Order deviation (explicit, 2026-12-05):** User approved: "skip Step 4/5 for now and start Step 6" and "Yes, Composio, Connections only, accept dev-session risk" (recommended path confirmed). We will do **Step 6 Connections only** first (Composio connector layer for Gmail + Google Calendar catalog/connect/disconnect/status/capabilities; Helm-owned records/normalized contracts/Step 3 approval+idempotency+audit boundary; no raw Composio end-user search; no Step 7/8 mail/calendar data APIs; no Memory CRUD). Step 1 Google Sign-In for app access is deferred by user; connections will be owned by current dev-session auth for now (accepted risk). Step 4 remains next in plan order after this deviation is closed.
  - **Steps remaining:** 5 (Steps 4,5,10,11,12) — Step 6/7/8 closed by explicit deviation + user sign-off.
  - **Repo state:** local uncommitted Step 3 closeout + review fix + Step 9 implementation/verification/sign-off closeout (2026-12-03).
- **Sign-off flow:** `payload_api/stepX` scripts + automated checks + `test.md` evidence + `appprove.md` physical verification -> your explicit sign-off -> mark `working_api.md` signed off for that step -> mark step complete in `implement.md`/`steps.md`.
- **Test tracking:** `test.md` contains S0-S12 verification cases; update test statuses/evidence as work is implemented and verified. `appprove.md` tracks assistant-executed checks and user physical sign-off.
- **Safety/process:** Never commit/push without explicit user request; ask before commit/push. No overlapping work - check plan/steps/trackers before implementing; record dependencies vs duplicates. Mark ✅ only when completed and verified.

## Product/Deployment Context (remember always)
- **Product direction:** Cross-platform app (web, desktop/Tauri, mobile/Capacitor) with cloud-deployed backend.
- **Business model:** User's business decision; codebase may be open-source or closed-source later. Keep architecture flexible and avoid hard-coding distribution assumptions.
- **Workflows:** Support user/business workflows as first-class product capability (tasks, approvals, automations, integrations, auditability).
- **Design implication:** Backend APIs must stay portable, secure, multi-device ready, and deployable to cloud environments.

## Architecture placement decisions (recorded 2026-12-05, planning note)

> **Status:** planning decision record only; no implementation started. Any step-order deviation still requires explicit user confirmation before execution (per rules).

- **Current repo reality:** no agentic skill/tool registry (web has local `agent.ts` only), no Temporal deps/refs, no LangGraph, no real connectors/providers (Step 6/7/8 not implemented; Step 3 action execution deferred as `outcome_unknown` for mail/calendar). CopilotKit runtime exists beside custom `/v1/chat/runs`; avoid two orchestration systems (prefer keeping v1 contracts, use internal engine behind them).
- **Connectors (where):** **Step 6** owns connector framework (Google OAuth start/callback, token vault/refresh, scopes/capabilities, health/disconnect, normalized provider interface). **Step 7/8** implement Mail/Calendar providers on that framework. **Step 12** owns secret handling, CSRF/session hardening, redaction, rate limits, observability. Do not hardcode provider logic in chat/UI routes.
- **Agentic skills (where):** **Step 11** owns backend Skill/Tool Registry. A “skill” is a product capability manifest bound to one/more tools (`id`, input/output schema, risk level, required scopes/connection, approval_required, idempotency key policy, audit/receipt). Skills call plain domain services from Steps 6/7/8/10; side effects go through Step 3 Action approve/deny + hash/expiry + idempotency + audit. Step 6 Memory is agent context, not a skill registry.
- **LangGraph (where):** **Step 11 primary runtime** for agent orchestration/state machine (plan -> tool select -> validate -> policy/approval gate -> execute -> wait/resume -> summarize), behind existing Step 2 `/v1/chat/runs` SSE and Step 3 task lifecycle (`running/waiting_approval|input/completed/failed/cancelled`) with task events/audit. **Step 12** adds durable checkpointer/replay/observability. Do not embed LangGraph inside Step 6/7/8/10 CRUD/domain services.
- **Temporal (where):** **Step 12 job/worker system** for durable/retryable/timed external work (retries, timers, queues, workflow IDs). Candidate workflows: `ExecuteApprovedAction`, `SyncMail`, `SyncCalendar`, `RefreshIdeas`, `ImportOrFillFile`, `RunAgentTask`. LangGraph decides next step; Temporal executes durable work safely. MVP fallback if Temporal deferred: DB-backed jobs/outbox + worker with idempotency keys; keep same interfaces for later Temporal adoption.
- **Key overlaps/dependencies:** 6 -> 7/8 (real providers need connector OAuth/tokens/scopes). 3 -> 7/8/11 (approved external execution must replace `outcome_unknown` safely). 10 -> 12 (object storage/signed URLs/ACL/PDF jobs; Step 2 deferred binary attach). 7 -> 10 (mail attachment import). 11 -> 6/7/8/10 (stable domain contracts first). 12 cross-cuts all (idempotency/audit/permissions/redaction/rate limits/realtime/workers).
- **Suggested safe sequencing (if parallel requested):** user proposed doing 6,7,8,10,11 simultaneously — **explicit confirmation required before execution** because this conflicts with one-step-at-a-time rule. If confirmed, do shared contract/foundation slice first (connector/action-exec/file-storage/job-outbox/skill-manifest interfaces), then parallel domain tracks 6+10 and 7+8 (mock providers behind interfaces), then Step 11 registry+LangGraph over stable services, then approved side-effect execution + Temporal/worker durability, then Step 12 hardening closeout.

## Google Sign-In + Composio/Connector plan (recorded 2026-12-05, planning note)

> **Status:** planning record only; no implementation started. User requested plan be written in `implement.md`. This does not change locked rules/order; any order deviation requires explicit confirmation before execution.

### Decision / distinction (important)
- **App login (Google Sign-In) is NOT the same as Gmail/Calendar connector access.**
  - **Google Sign-In (app identity):** proves who the user is so they can access Helm. Minimal scopes (`openid email profile`). Creates/links Helm user + app session.
  - **Gmail/Calendar connection (data access):** grants Helm permission to read/send mail or read/write calendar. Separate consent, offline access, provider scopes, revocable. Owned by Step 6/7/8 connector model.
- **Composio:** can be used as the **connector/execution layer** for Gmail/Calendar (and future apps) — connected accounts + toolkit actions/tools. Composio is **not** the Helm user-identity source of truth and should not replace app sign-in. Gmail/Calendar remain Google services; Composio is an integration layer to them.
- **Recommended:** direct Google OIDC/OAuth for **Helm app login** (identity/session). Use Composio (or direct Google APIs) for **Google Workspace connectors** (mail/calendar capabilities). Link records by `userId`; keep consents/scopes separate.

### Step fit (explicit)
- **Step 1 (App Shell / Identity/Auth slice; touches completed Step 1) — FIRST for outside-user access:** Google Sign-In for Helm app access (identity only: `openid email profile`), OAuth 2.0 Authorization Code + OIDC (server-side, PKCE/state/nonce), real DB sessions, `/v1/auth/google/start|callback`, preserve `/v1/me` contract, logout, gate dev-session to dev-only. This is the correct first auth method for “login with Google to use Helm”. Requires explicit confirmation before implementation because it modifies completed Step 1 auth behavior.
- **Step 12 (Cross-cutting hardening):** session security, CSRF for cookie-auth mutations, auth/connector rate limits, secret handling, audit events, observability/redaction, durable worker/retry/idempotency for sync/approved executions. Applies alongside Step 1 auth hardening.
- **Step 6 (Apps/Connections/Memory/Identity) — AFTER app login:** Composio (or direct Google) connector framework for Gmail/Calendar as **data-access connections** (separate from login): connection records, connected-account/OAuth start/callback, scopes/capabilities, health, disconnect, token/reference storage.
- **Step 7 (Mail):** Gmail provider adapter on Step 6 connector; normalized mail read/thread/draft/import/sync. Send executes only via Step 3 approved action.
- **Step 8 (Calendar):** Google Calendar provider adapter on Step 6 connector; normalized event read/range/detail/sync. Create/update/delete execute only via Step 3 approved action.
- **Step 3 (Actions/Approvals, existing gate):** approval/idempotency/hash/expiry/audit gate for external side effects (mail send, calendar write, connector mutations as needed). Remove `outcome_unknown` only when real execution is implemented/verified.
- **Step 10 (Files/Documents):** only mail-attachment import -> Helm artifact/file/object storage touchpoint.
- **Step 11 (Agent tools/skills):** expose mail/calendar/connector operations as backend skills/tools with schema/policy/approval/receipt; no direct raw side-effect calls.
- **Step 2/4/5/9:** no direct ownership; consume only through stable APIs/events if needed.

**Execution order (explicit):** Step 1 app Google Sign-In + Step 12 auth hardening (first) -> Step 6 Composio connector framework -> Step 7/8 Gmail/Calendar -> Step 11 skills/tools. The previously requested “start Step 6 first” deviation is **not safe before Step 1 login** unless explicitly reconfirmed with that risk accepted.

### Best implementation plan

#### A. App Google login (identity/access) — fits Step 1 auth replacement + Step 12 hardening
1. **Config/env:** add `GOOGLE_AUTH_CLIENT_ID`, `GOOGLE_AUTH_CLIENT_SECRET`, `GOOGLE_AUTH_REDIRECT_URI`, `APP_WEB_URL`, `SESSION_SECRET` (already), secure cookie settings; keep secrets server-side only.
2. **Data model (DB, additive migration):**
   - `users`: keep existing; ensure stable `email`, `name`, `avatar_url`, `email_verified`, `status`.
   - `auth_identities` (or `user_identities`): `id`, `user_id`, `provider` (`google`), `provider_subject` (Google `sub`), `email`, `email_verified`, `created_at`, unique(provider, provider_subject).
   - `sessions`: replace/extend dev-session scaffold with real sessions (`id/secret hash`, `user_id`, `expires_at`, `created_at`, `last_seen_at`, `ip/user_agent` minimal, `revoked_at`).
   - `oauth_states` (short-lived): state/nonce/PKCE verifier hash/redirect target/expires_at for CSRF/replay protection.
3. **Backend endpoints (v1):**
   - `GET /v1/auth/google/start` → generate state+nonce+PKCE, store short-lived record, redirect to Google OIDC consent (scopes `openid email profile`).
   - `GET /v1/auth/google/callback` → validate state, exchange code server-side, verify ID token (`iss/aud/exp/nonce/sub/email`), upsert user + identity, create session, set HttpOnly/Secure/SameSite cookie, redirect to app.
   - `GET /v1/me` (existing) → returns authenticated Helm user; 401 when no session.
   - `POST /v1/auth/logout` (existing) → revoke session cookie/server session.
   - `POST /v1/auth/dev-session` → keep only behind explicit dev flag (`NODE_ENV=development` + config), disabled in production.
4. **Session/security:** server-side session store (DB/Redis later), HttpOnly+Secure+SameSite cookies, CSRF protection for cookie-auth mutating routes, rate limit auth endpoints, audit login/logout/security events, no tokens in localStorage.
5. **Frontend (web first):** login screen/button “Continue with Google” → backend start endpoint; callback returns to app; `store` bootstrap calls `/v1/me`; on 401 show login; logout calls `/v1/auth/logout`. Desktop/mobile (Tauri/Capacitor) use platform-safe deep-link/callback handling (follow-up design when implementing).
6. **Account policy (confirm before build):** allowlist/invite-only vs any Google account; first user bootstrap/admin; account linking by verified email (only if explicitly allowed).

#### B. Google connector for Gmail/Calendar (data access) — Step 6/7/8
1. **Step 6 connector framework:** `connections` table (`user_id`, `provider`, `external_account_id`, `status`, `scopes/capabilities`, `health`, `last_sync_at`, `created_at`), encrypted token/reference storage (or Composio connected-account reference), owner-scoped CRUD.
2. **Composio-backed connect flow:** `POST /v1/connections/google/start` creates Composio auth/connection request for requested capabilities (`gmail`, `calendar`) and returns redirect URL; callback/webhook/poll finalizes Helm connection record. Request minimal scopes per capability; separate consent from login.
3. **Steps 7/8 providers:** Mail/Calendar services use Helm connection -> provider adapter -> Composio toolkit/action (or direct Google API). Normalize into Helm mail/calendar models; sync jobs via Step 12 worker/Temporal.
4. **Safety:** no direct send/calendar-write without Step 3 Action approval + idempotency/hash/audit; execute approved actions via worker; log receipts/errors.

#### C. Cross-cutting overlap to handle
- **Step 1:** already has dev-session; real login replaces it in prod but must preserve `/v1/me` contract shape where possible.
- **Step 6:** Google OAuth here is for connector scopes, not login. Reuse OAuth utilities carefully but keep separate client/config/records.
- **Step 12:** session hardening, CSRF, rate limits, audit, secrets, observability.
- **Step 11:** Gmail/Calendar skills/tools consume Step 7/8 services and Step 6 connection capabilities; never call raw provider side effects without policy/approval.

#### D. Execution order (recommended)
1. **Step 12-auth slice (or Step 1 hardening slice):** real Google Sign-In + DB sessions + `/v1/me`/logout + dev-session gated. (prerequisite for real multi-user access)
2. **Step 6:** connector framework + Google/Composio connected account for Gmail/Calendar.
3. **Steps 7/8:** read/sync + draft/create proposals; approved execution via Step 3+worker.
4. **Step 11:** register mail/calendar skills/tools over stable services.

*Note:* this touches completed Step 1 and crosses Step 12 concerns; implement only after updating `steps.md`/`test.md` for the chosen step slice and getting explicit confirmation for any order deviation.

## Status Legend
- ✅ Completed and verified
- ❌ Not completed / not started
- [~] In progress

---

## ✅ Step 0 - Backend Installation and Setup

**Goal achieved:** Backend skeleton runs, legacy endpoints preserved, baseline conventions added.

### Completed checklist
- ✅ Split `apps/api/src/index.ts` into modular skeleton: `app.ts`, `server.ts` role kept in `index.ts`, `config/env.ts`, `lib/logger.ts`, `middleware/*`, `routes/*`, `types/express.d.ts`.
- ✅ Added Zod env validation (`NODE_ENV`, `PORT`, `CORS_ORIGIN`, `OPENAI_*`, `SESSION_SECRET`, `DATABASE_URL`, `REDIS_URL`).
- ✅ Added request/correlation ID middleware; response includes `x-request-id`.
- ✅ Added standard error envelope `{ error: { code, message, retryable, details? } }`, Zod validation helper, 404 handler, async-safe error handler.
- ✅ Added Pino structured logging with redaction for auth/cookies/secrets/tokens.
- ✅ Added auth scaffold: `requireAuth`/`optionalAuth`, local dev user (`usr_local_dev`) for Step 0 only.
- ✅ Preserved legacy endpoints: `GET /health`, `GET /api/chat`, `POST /api/chat`, `/api/copilotkit`.
- ✅ Added new baseline endpoints: `GET /v1/health`, `GET /v1/ready`, `GET /v1/me`, `PATCH /v1/me/preferences` (scaffold).
- ✅ Updated `apps/api/.env.example`; created local `apps/api/.env` when missing (gitignored).
- ✅ Added deps: `zod`, `pino`, `pino-http`, `pino-pretty`.

### Verification
- ✅ `pnpm --filter @helm/api typecheck` - pass
- ✅ `pnpm --filter @helm/api build` - pass
- ✅ Smoke test: `/health`, `/api/chat`, `/v1/ready`, `/v1/me` returned expected JSON

### Notes / follow-ups
- `/v1/ready` now performs real DB check when `DATABASE_URL` configured (Step 1). Redis still config-reported.
- Auth is DB-backed session scaffold for local dev; replace with real session/OIDC before production.
- DB/migrations for Step 1 shell entities added; broader persistence/idempotency/audit still pending for later steps.
- Detailed API/status log maintained in `book-apr.md`.

---

## ✅ Step 1 - App Shell / Navigation / Identity (Plan_Backend.md §1)

- **Completed:** Backend routes, DB schema/migrations, dev session auth, owner-scope filtering, and frontend `store.tsx` shell wiring implemented and verified. User physically signed off on 2026-11-29.
- **Verified 2026-11-29:** DB migrations applied; `/v1/ready` DB ok; dev session + `/v1/me`; preferences persisted; agent identity persisted; workspace summary; threads list/create/rename/archive; notifications list/read/read-all; logout invalidation; cross-user owner-scope negative; 401/404 envelopes. `pnpm --filter @helm/api typecheck/build` and `pnpm --filter @helm/web typecheck` pass. Physical UI sign-off recorded in `appprove.md`.
- ✅ `GET /v1/me` real user/profile from DB/session
- ✅ `GET/PATCH /v1/agent/identity` persisted identity
- ✅ `GET/PATCH /v1/me/preferences` persisted preferences/theme sync
- ✅ `GET /v1/workspace/summary` counts/badges/active task
- ✅ Threads: `GET/POST /v1/threads`, `PATCH /v1/threads/:id`, `POST /v1/threads/:id/archive`
- ✅ Notifications: `GET /v1/notifications`, `PATCH /v1/notifications/:id/read`, `POST /v1/notifications/read-all`
- ✅ Frontend `store.tsx` wired to backend for shell data

## ✅ Step 2 - Chat / AI (Plan_Backend.md §2)

- **Completed:** Backend + frontend chat baseline implemented and physically signed off (2026-11-29). Persisted thread messages, chat runs with SSE/JSON fallback, cancel, choice selection, attachment metadata upload stub, computer session/action stubs, and explicit 501 card-hydration contract stubs; frontend wired in `api.ts`, `store.tsx`, and `Chat.tsx`. Legacy `/api/chat` preserved.
- **Verified 2026-11-29:** DB migration `0001_flashy_miracleman.sql` applied (`thread_messages`, `chat_runs`, `message_attachments`, `computer_sessions`, `choice_selections`). `pnpm --filter @helm/api typecheck/build` and `pnpm --filter @helm/web typecheck` pass. `payload_api/step2/test_step2.py` 10/10 pass. SSE smoke observed `run.started,message.delta,message.completed,run.completed`. In-flight cancel verified (`run.cancelled`, status cancelled, partial assistant text persisted). Physical UI sign-off recorded in `appprove.md`.
- **Deferred by plan (not Step 2 blockers):** Real card hydration (Steps 3/9/10), binary/object storage + thread attach (Step 10), computer runtime/UI (Step 9).
- ✅ Persisted thread messages: `GET/POST /v1/threads/:id/messages`
- ✅ Chat runs/streaming: `POST /v1/chat/runs` (SSE/JSON), `GET /v1/chat/runs/:runId`
- ✅ Cancel run: `POST /v1/chat/:runId/cancel` (idempotent; in-flight cancel evidence recorded)
- ✅ Choice selection: `POST /v1/chat/messages/:id/choices`
- ✅ Attachments metadata stub: `POST /v1/files/upload` (binary/object storage + thread attach deferred to Step 10)
- ✅ Computer session stubs: `GET/POST /v1/computer/session`, `POST /v1/computer/actions` (runtime/UI deferred to Step 9)
- ✅ Card hydration contract stubs: `GET /v1/tasks/:id`, `/v1/browsers/:id`, `/v1/files/:id`, `/v1/artifacts/:id`, `/v1/actions/:id` (501 `not_implemented`; real hydration deferred to owning steps)

## ✅ Step 3 - Activity / Tasks / Approvals (Plan_Backend.md §3)

- **Completed:** Step 3 closed by explicit user decision on 2026-11-29 to move to Step 4; user stated activity step UI will be redesigned later.
- **Verified 2026-11-29:** DB migration `0002_step3_activity_tasks_actions.sql` applied. Owner-scoped activity/actions/tasks/agent-status/workspace-summary APIs implemented. `payload_api/step3/test_step3.py` 19/19 PASS. `pnpm --filter @helm/api typecheck/build` PASS. `pnpm --filter @helm/web typecheck` PASS. P3-01/02/03 physically passed earlier. Review-sheet decision error surfaced (store rethrow + Details inline error).
- **Deferred by explicit user decision (not silent completion):** P3-04/05/06/07 physical UI redesign/re-verification deferred; user will redesign activity/task UI flows later. Mail/calendar external execution remains deferred to Steps 7/8; approvals record explicit `outcome_unknown`.
- ✅ Activity feed - `GET /v1/activity` backend/store/UI wired.
- ✅ Action proposals/approve/deny/audit - idempotency + hash + expiry + audit; P3-01/02/03 physical PASS.
- ✅ Task lifecycle - create/list/detail/events/input/cancel; backend smoke PASS; UI redesign pass applied, physical re-verification deferred by user decision.
- ✅ Workspace summary/agent status - Step 3 counts/state wired; P3-07 physical verification deferred by user decision.

## ❌ Step 4 - Ideas (plan_backend.md §4)
- ❌ Ideas list/refresh/accept/dismiss

## ❌ Step 5 - Goals (plan_backend.md §5)
- ❌ Goals CRUD + milestone toggle/status transitions

## ✅ Step 6 - Apps / Connections (Connections-only, Composio) (Plan_Backend.md §6)

**Completed:** Connections-only Step 6 slice (user-approved deviation 2026-12-05: skip Step 4/5, Composio connector layer, Connections only, dev-session risk accepted). Helm-owned catalog/connect/disconnect/status/capabilities for Gmail + Google Calendar via Composio; no raw Composio end-user search; no Memory CRUD. Physically signed off by user 2026-12-05 ("successfully connected composio", Step 6/7/8 completed).

**Verified 2026-12-05:**
- `pnpm --filter @helm/web typecheck` PASS; `pnpm --filter @helm/api typecheck` PASS; `pnpm --filter @helm/api build` PASS.
- `pnpm --filter @helm/api db:migrate` PASS (`0004_step6_connections.sql`; BOM fix applied to migration/journal during implementation).
- `python payload_api/step6/test_step6.py --base-url http://localhost:8791` => 7 PASS, 0 FAIL, 0 SKIP (dev session, catalog 3 items gmail/calendar/computer, list shape, start-connect explicit `composio_not_configured` when env missing, unsupported provider 400, missing delete 404).
- Manual negatives: invalid callback state -> 400 `invalid_state`; two-dev-session owner-scope cross-user delete -> 404 and owner row preserved; owner disconnect -> 200 then repeat -> 200.
- Live Composio: API key + Gmail/Google Calendar auth config IDs verified in same Composio project; link-create API returned 201 redirect for both providers; user confirmed Gmail+Google Calendar connected in Apps. Running API check: `google-gmail status=connected externalAccountId present`, `google-calendar status=connected externalAccountId present`.

**Deferred by plan (not Step 6 blockers):** Step 1 Google Sign-In (connections currently owned by dev-session auth, accepted risk); Step 7/8 full product UX beyond sync/connect smoke; Memory/identity breadth beyond existing Step 1 identity; optional `/v1/connections/:id/refresh`; Composio remote revoke on disconnect.

- ✅ `GET /v1/connections/catalog?query=` (Helm-supported catalog; no raw Composio catalog passthrough)
- ✅ `GET /v1/connections` (owner-scoped)
- ✅ `POST /v1/connections/:provider/start` (Composio link / local computer connect; explicit config errors)
- ✅ `GET /v1/connections/:provider/callback?state=...` (state/expiry/provider/ownership validation; redirect to Apps)
- ✅ `DELETE /v1/connections/:id` (owner-scoped disconnect; idempotent status)
- ✅ Additive schema/migration: `connections`, `connection_auth_states`
- ✅ Apps UI wired (catalog/search/connect/disconnect/status/callback params)

## ✅ Step 7 - Mail (Plan_Backend.md §7)

**Completed:** Minimal Composio-backed mail slice on Step 6 connections (user-approved Step 6-8 deviation). Mail sync/read/draft persistence via Helm APIs; direct send blocked and send side effect requires Step 3 approved action path. Physically signed off by user 2026-12-05.

**Verified 2026-12-05:**
- `python payload_api/step7/test_step7.py --base-url http://localhost:8793` => 6 PASS, 0 FAIL, 0 SKIP (dev session, mail list, draft create/patch, direct send blocked 409 `approval_required`, sync explicit not-configured when env missing).
- Live (after Composio connected): `POST /v1/mail/sync` => 200 `{"ok":true,"count":20}` via running API.
- Code fix applied during live verification: Composio execution switched from `/actions/{tool}/execute` to v3 `/tools/execute/{tool}` with `user_id` + `connected_account_id` (fixed 404). `pnpm --filter @helm/api typecheck` PASS; `pnpm --filter @helm/api build` PASS.

**Deferred by plan (not Step 7 blockers):** Rich mail UI polish/threading, attachment workflows beyond existing file flows, full Gmail coverage, production token/session hardening (Step 12), broader automated live-provider assertions.

- ✅ `GET /v1/mail` (owner-scoped list/filter)
- ✅ `GET /v1/mail/:id` / `PATCH /v1/mail/:id`
- ✅ `GET/POST/PATCH /v1/mail/drafts...` (Helm-owned draft persistence)
- ✅ `POST /v1/mail/sync` (Composio Gmail fetch; explicit config/connect errors)
- ✅ `POST /v1/mail/send` blocked (`409 approval_required`) — send only through approved Step 3 action execution
- ✅ Additive schema/migration: `mail_drafts`, `mail_messages` (`0006_step7_8_mail_calendar.sql`)

## ✅ Step 8 - Calendar (Plan_Backend.md §8)

**Completed:** Minimal Composio-backed calendar slice on Step 6 connections (user-approved Step 6-8 deviation). Event sync/read via Helm APIs; direct create/mutation blocked and calendar side effects require Step 3 approved action path. Physically signed off by user 2026-12-05.

**Verified 2026-12-05:**
- `python payload_api/step8/test_step8.py --base-url http://localhost:8793` => 4 PASS, 0 FAIL, 0 SKIP (dev session, events list, direct create blocked 409 `approval_required`, sync explicit not-configured when env missing).
- Live (after Composio connected): `POST /v1/calendar/sync` => 200 `{"ok":true,"count":0}` (sync succeeded; no events returned by provider in tested range).
- Same Composio v3 execute fix as Step 7 (`/tools/execute/{tool}`, `user_id`, `connected_account_id`). `pnpm --filter @helm/api typecheck` PASS; `pnpm --filter @helm/api build` PASS.

**Deferred by plan (not Step 8 blockers):** Rich calendar UI/range controls polish, event create/update/delete UX wiring beyond action approval path, recurrence/full Google Calendar coverage, broader live-provider assertions.

- ✅ `GET /v1/calendar/events?from=&to=` (owner-scoped)
- ✅ `GET /v1/calendar/events/:id`
- ✅ `POST /v1/calendar/sync` (Composio Google Calendar fetch; explicit config/connect errors)
- ✅ `POST /v1/calendar/events` blocked (`409 approval_required`) — mutations only through approved Step 3 action execution
- ✅ Approved action executor wired for `calendar.create|update|delete` (Composio; explicit outcome when not configured)
- ✅ Additive schema/migration: `calendar_events_cache` (`0006_step7_8_mail_calendar.sql`)

## [~] Step 9 - Browser / Agent Computer (Plan_Backend.md §9) — automated verification done; physical sign-off pending (2026-12-03)

- **Status:** [~] Automated verification done; awaiting explicit physical sign-off. User approved Step 9 pass before Step 4 (2026-12-03). Contract decisions: keep v1 session paths; add DELETE+SSE (`/v1/browser/sessions/:id`, `/v1/computer/sessions/:id`, `.../:id/stream`); keep legacy Step 2 computer stubs deprecated, not removed. Desktop/computer runtime kept as-is.
- **Verified 2026-12-03 (automated):** `pnpm --filter @helm/api typecheck/build` PASS; `pnpm --filter @helm/web typecheck` PASS. `python HelmUI/payload_api/step9/test_step9.py --base-url http://localhost:8788` => **23/23 PASS, 0 WARN, 0 FAIL** (temp API on 8788 because 8787 occupied). Smoke covered browser/desktop create/list/detail/owner-scope/control take+return/stream/delete, browser delete idempotent, desktop observe+action(wait, actor=human), browser hydration, legacy `/v1/computer/session`+`/v1/computer/actions` compatibility.
- **Partially verified / env-dependent:** desktop screenshot endpoint and POST `/close` (DELETE covered) not individually smoke-asserted. Browser-worker/KDE containers were running locally. Reported in trackers.
- **Remaining for Step 9 completion:** your physical UI sign-off in `approve.md` P9-01..P9-05. After explicit sign-off, close Step 9 across all trackers and return to Step 4.

## ❌ Step 10 - Files / Documents (plan_backend.md §10)
- ❌ Files list/detail/content/fields/upload/import/fill with signed/authorized access

## ❌ Step 11 - Agent Tools -> Backend Capability Mapping (plan_backend.md §11)
- ❌ Backend tool registry, schema validation, policy gate, approval/receipt integration

## ❌ Step 12 - Cross-Cutting Backend Requirements (plan_backend.md §12)
- ❌ Auth/session hardening
- ❌ Persistence replaces localStorage as source of truth
- ❌ Realtime + replay
- ❌ Action safety/idempotency/audit
- ❌ Object storage + signed URLs
- ❌ Workers/jobs
- ❌ Search/indexing
- ❌ Permissions/privacy/redaction
- ❌ Observability/metrics/traces/rate limits




## 2026-12-05 Step 6 (Connections-only, Composio) � pre-work started (no implementation yet)

- **User confirmation recorded:** "Approved: skip Step 4/5 for now and start Step 6" + "Composio as connector layer" + "Connections only" + "accept dev-session risk".
- **Scope locked for this slice:** Gmail + Google Calendar connector catalog/connect/disconnect/status/capabilities via Composio; Helm-owned connection records/normalized contracts and Step 3 approval/idempotency/audit boundary preserved. No raw Composio end-user search. No Step 7/8 mail/calendar data APIs/sync/send/event CRUD. No Memory CRUD. Step 1 Google Sign-In deferred (dev-session ownership risk accepted).
- **Pre-work done (docs only):** updated `Docs/implement.md` status + deviation record; added Step 6 execution checklist to `Docs/steps.md`; added S6 advance targets to `Docs/test.md`; added Step 6 planned rows/placeholders to `Docs/book-apr.md`, `Docs/working_api.md`, `Docs/doces-apis-.md`; replaced `payload_api/step6/test_step6.py` placeholder with runnable skeleton.
- **Next:** inspect existing API/web code for connections touchpoints, confirm Composio env/config contract, then implement only Step 6 Connections-only slice (schema/routes/service/UI), run static checks + smoke, record evidence, request physical sign-off.
- **2026-12-05 Step 6 (Connections-only, Composio) - implementation progress (not signed off):** Added API/web connector foundation (env vars, `connections`+`connection_auth_states` migration applied, catalog/service/route, Apps UI Connect/Disconnect/search). Evidence: `pnpm --filter @helm/web typecheck` PASS; `pnpm --filter @helm/api typecheck` PASS; `pnpm --filter @helm/api build` PASS; `pnpm --filter @helm/api db:migrate` PASS (applied `0004_step6_connections.sql`; fixed BOM in migration/journal). `python payload_api/step6/test_step6.py --base-url http://localhost:8791` => **7 PASS, 0 FAIL, 0 SKIP** (dev session; catalog 3 items incl gmail/calendar/computer; list shape; start connect without Composio key returns explicit 503 `composio_not_configured`; unsupported provider 400; missing delete 404). Manual negatives: callback `?state=bogus` -> 400 `invalid_state`; two-dev-session owner-scope cross-user delete -> 404 and owner row preserved; owner disconnect -> 200 then repeat -> 200 (idempotent). Remaining: live Composio redirect/callback with real env+Google consent, physical UI sign-off P6-01..P6-05.
- **Remaining for Step 6 close:** owner-scope negative smoke, disconnect smoke, callback invalid-state smoke, live Composio connect test with real env (`COMPOSIO_API_KEY`, `COMPOSIO_GMAIL_AUTH_CONFIG_ID`, `COMPOSIO_GOOGLECALENDAR_AUTH_CONFIG_ID`, `API_PUBLIC_URL`, `APP_WEB_URL`), physical UI sign-off P6-01..05, then tracker close.
