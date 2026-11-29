# Helm App Approval / Physical Verification

> **Purpose:** Physical/manual verification record for implemented functionality. This file is for you (the reviewer) to see what I tested, how I tested it, what passed, what still needs visual confirmation in the running app, and where to sign off.
> **Rule:** I mark "Automated/API Verified" only when I executed it. "Physical App Verified" is for your manual confirmation in the UI. Do not treat automated checks as full UX approval.

## Status Legend
- ✅ Automated/API verified by assistant
- 🧪 Ready for your physical verification
- ⏳ Pending / not executed
- ❌ Failed

## Step 1 - App Shell / Navigation / Identity (Plan_Backend.md §1, 2026-11-29) — ✅ SIGNED OFF

**Step scope:** DB-backed auth/session, `/v1/me`, preferences, agent identity, workspace summary, threads, notifications, and frontend shell wiring in `apps/web/src/store.tsx`.
**Sign-off:** User confirmed physical verification/sign-off on 2026-11-29. Step 1 marked complete.

### Environment used by assistant
- Docker Postgres 16 (`helmui-postgres-1`)
- API: `apps/api` built and run on `http://localhost:8787`
- DB: `postgres://helm:helm@localhost:5432/helm`
- Migrations: `pnpm --filter @helm/api exec tsx src/db/migrate.ts`

### Automated/API checks executed

| ID | What was tested | How I tested | Result | Evidence |
|---|---|---|---|---|
| A1 | API typecheck/build | `pnpm --filter @helm/api typecheck` and `build` | ✅ | Both passed |
| A2 | Web typecheck | `pnpm --filter @helm/web typecheck` | ✅ | Passed |
| A3 | DB migration | `drizzle` migration applied on clean DB | ✅ | `migrations applied` |
| A4 | Readiness | `GET /v1/ready` | ✅ | `{"ok":true,"checks":{"api":"ok","database":"ok","redis":"configured"}}` |
| A5 | Dev session bootstrap | `POST /v1/auth/dev-session` | ✅ | 200, returned `ok:true` and expiry; session cookie set |
| A6 | Auth required | Unauthenticated `GET /v1/me` | ✅ | 401 standard envelope `unauthorized` |
| A7 | Current user/profile | Authenticated `GET /v1/me` | ✅ | Returned `usr_local_dev`, preferences, identity, summary |
| A8 | Preferences persistence | `PATCH /v1/me/preferences` theme=`ocean`, then `GET /v1/me` | ✅ | Theme persisted/read back as `ocean` |
| A9 | Identity persistence | `PATCH /v1/agent/identity` name/tone/avatar/showChatUpdates | ✅ | Persisted `concise/lilac/showChatUpdates:false` |
| A10 | Workspace summary | `GET /v1/workspace/summary` | ✅ | Returned unread/approvals/ideas/activeTask/threadCount |
| A11 | Threads list/create | `GET /v1/threads`, `POST /v1/threads` | ✅ | Main thread listed; created new thread ID returned |
| A12 | Thread rename/archive | `PATCH /v1/threads/:id`, `POST /v1/threads/:id/archive` | ✅ | Renamed and archived; main thread guarded in code |
| A13 | Notifications list/read/read-all | `GET /v1/notifications`, `PATCH /v1/notifications/:id/read`, `POST /v1/notifications/read-all` | ✅ | Read marked true; read-all idempotent (`updated:0`) |
| A14 | Logout invalidation | `POST /v1/auth/logout`, then `GET /v1/me` with same session | ✅ | Logout returned ok; subsequent `/v1/me` returned 401 |
| A15 | Cross-user owner scope | Seeded second user/session; bearer token for user2 listed notifications; attempted read of user1 notification | ✅ | User2 saw only own notification; reading user1 notification returned 404 `not_found` (no leak) |
| A16 | 404 envelope | `GET /v1/nope` | ✅ | Standard error envelope returned |

### Physical verification you should do in the running app

> Run: `docker compose up -d postgres` then `pnpm dev` (or `pnpm dev:api` + `pnpm dev:web`). Open web app at `http://localhost:5173`.

| ID | What to verify | Steps | Expected result | Your sign-off |
|---|---|---|---|---|
| P1 | App loads shell from backend | Open app fresh; check top/side identity, theme, threads, notifications bell. | UI loads without shell errors; identity/profile/theme reflect backend data. | [ ] Pass [ ] Fail |
| P2 | Theme persistence | Change Appearance theme; refresh page/reopen app. | Selected theme persists after reload (backend-backed). | [ ] Pass [ ] Fail |
| P3 | Agent identity persistence | In Apps/Identity settings, change name/tone/avatar/showChatUpdates; refresh. | Changes persist after reload and appear in shell. | [ ] Pass [ ] Fail |
| P4 | Threads create/rename/archive | Create side chat, rename it, archive it, restore if available. | Thread operations update UI and persist after refresh. | [ ] Pass [ ] Fail |
| P5 | Notifications read/read-all | Open notifications; mark one read; use read-all if present. | Read state updates and persists after refresh. | [ ] Pass [ ] Fail |
| P6 | Workspace summary/counts | Observe badges/counts for notifications/approvals/ideas/active task. | Counts match backend summary; no obvious stale mock counts for migrated fields. | [ ] Pass [ ] Fail |
| P7 | Auth/session behavior | Clear cookies/session or use logout flow if exposed; reload. | App recovers via dev-session bootstrap in dev, or shows clear auth state; no cross-user stale data. | [ ] Pass [ ] Fail |

### Known gaps / not fully verified
- Full browser UI smoke was not executed by assistant (web build was started but not completed in this run due long build timeout; API smoke covered backend behavior).
- Cross-user test used seeded DB records and bearer token; no second real browser session UX test.
- Production auth hardening (OIDC/CSRF/secure cookie strategy) not complete; current dev-session route is dev-only by design.
- Redis is configured but not a real readiness dependency yet.

### Assistant conclusion
- **Backend Step 1 shell APIs:** automated/API verified.
- **Frontend shell wiring:** code wired and typechecked; needs your physical UI verification before calling Step 1 fully complete.

---

## Step 2 — Chat / AI (✅ signed off 2026-11-29)

**Status:** Backend+frontend baseline implemented, smoke-verified, and physically signed off by user on 2026-11-29.  
**Boundary:** Section A = assistant-executed checks (API/payload/static/SSE smoke). Section B = your physical UI verification/sign-off.

### A. Assistant-executed checks (completed 2026-11-29)

| ID | Check (assistant-executed) | Result | Evidence / Notes |
|---|---|---|---|
| A2-01 | API typecheck | ✅ PASS | pnpm --filter @helm/api typecheck |
| A2-02 | API build | ✅ PASS | pnpm --filter @helm/api build |
| A2-03 | Web typecheck | ✅ PASS | pnpm --filter @helm/web typecheck |
| A2-04 | Step 2 payload smoke script | ✅ PASS (10/10) | python payload_api/step2/test_step2.py --base-url http://localhost:8787 |
| A2-05 | SSE chat run smoke | ✅ PASS | Observed 
un.started,message.delta,message.completed,run.completed |
| A2-06 | In-flight cancel smoke | ✅ PASS | POST /v1/chat/:runId/cancel on active SSE run: status:cancelled, stream 
un.cancelled, partial assistant text persisted (
un_880f1b5ae01248f98a1f) |
| A2-07 | Hydration 501 contract | ✅ PASS | GET /v1/tasks/:id returned explicit 501 
ot_implemented; other card hydration endpoints same stub contract |
| A2-08 | Choice selection persistence | ✅ PASS | POST /v1/chat/messages/:id/choices payload smoke PASS |
| A2-09 | File upload metadata stub | ✅ PASS | POST /v1/files/upload payload smoke PASS (metadata_only) |
| A2-10 | Computer session/action stubs | ✅ PASS | GET/POST /v1/computer/session, POST /v1/computer/actions payload smoke PASS |

### B. Your physical verification checklist (please sign off)

| ID | What to verify in app | How to verify | Result |
|---|---|---|---|
| P2-01 | Thread message persistence | Send messages in a thread, reload app; messages reload from backend | [x] Pass [ ] Fail |
| P2-02 | Chat streaming | Send prompt; assistant response streams progressively | [x] Pass [ ] Fail |
| P2-03 | Cancel run | Start a long run and press Stop; run cancels cleanly | [x] Pass [ ] Fail |
| P2-04 | Choice selection | Click a choice card option; selection persists after reload | [x] Pass [ ] Fail |
| P2-05 | Attachment upload | Attach file in chat and send; metadata upload recorded/prompt includes attachment | [x] Pass [ ] Fail |
| P2-06 | Computer session stub | Open computer/session flow; endpoint responds (runtime deferred Step 9) | [x] Pass [ ] Fail |

### C. Sign-off

- **User physical verification:** [x] Passed
- **Signed off by:** User (chat confirmation)
- **Date:** 2026-11-29
- **Notes/issues:** User confirmed "All passed checked physically step 2 working complete sign-off". Deferred by plan: real card hydration (Steps 3/9/10), binary object storage/thread attach (Step 10), computer runtime/UI (Step 9).



---

## Step 3 — Activity / Tasks / Approvals (in progress, 2026-11-29)

**Status:** Backend/frontend baseline partially implemented and automated smoke-verified. **Not signed off.**  
**Boundary:** Section A = assistant-executed checks. Section B = your physical UI verification/sign-off.

### A. Assistant-executed checks (2026-11-29)

| ID | Check (assistant-executed) | Result | Evidence / Notes |
|---|---|---|---|
| A3-01 | DB migration apply | ✅ PASS | pnpm --filter @helm/api exec drizzle-kit migrate applied  002_step3_activity_tasks_actions.sql. |
| A3-02 | API typecheck | ✅ PASS | pnpm --filter @helm/api typecheck. |
| A3-03 | API build | ✅ PASS | pnpm --filter @helm/api build. |
| A3-04 | Web typecheck | ✅ PASS | pnpm --filter @helm/web typecheck. |
| A3-05 | Step 3 payload smoke | ✅ PASS (19/19) | `python payload_api/step3/test_step3.py --base-url http://localhost:8787` including agent status. | `python payload_api/step3/test_step3.py --base-url http://localhost:8787` after dev-session multi-user + task lifecycle fixes. | python payload_api/step3/test_step3.py --base-url http://localhost:8787 after dev-session multi-user + task lifecycle fixes. |
| A3-06 | Action approve idempotency | ✅ PASS | Smoke: same idempotency key returned 200 with idempotent:true, same outcome_unknown deferred result. |
| A3-07 | Action audit trail | ✅ PASS | Smoke: GET /v1/actions/:id/audit 200. |
| A3-08 | Task lifecycle/events/input/cancel | ✅ PASS | Smoke: create/get/events/input/cancel/cancel-idempotent all PASS. |
| A3-09 | Activity feed | ✅ PASS | Smoke: GET /v1/activity 200. |
| A3-10 | Workspace summary counts | ✅ PASS | Smoke: GET /v1/workspace/summary 200; summary now derives awaitingApprovals/activeTask. |
| A3-11 | Owner-scope negative | ✅ PASS | Smoke: second dev-session user GET action owned by first user returned 404. |
| A3-12 | Deny idempotency / expiry / terminal guard | ✅ PASS (partial scope) | Deny idempotent PASS, past-expiry create rejected 400, approve-after-deny 409. Hash-mismatch guard automated via controlled DB tamper fixture (409 `action_hash_mismatch`). |

### B. Your physical verification checklist (please sign off)

| ID | What to verify in app | How to verify | Result |
|---|---|---|---|
| P3-01 | Activity feed loads | Open Activity; pending actions and recent activity appear from backend. | [x] Pass [ ] Fail |
| P3-02 | Action review approve | Approve a pending action; status/result updates; no false external side-effect claim for mail/calendar deferred execution. | [x] Pass [ ] Fail |
| P3-03 | Action review deny | Deny a pending action; status updates and persists after reload. | [x] Pass [ ] Fail |
| P3-04 | Delegate/create task | Create/delegate task; task appears in task surfaces/activity and persists after reload. | [ ] Pass [x] Fail |
| P3-05 | Task detail/events | Open task detail; plan/events/result render from backend data. | [ ] Pass [x] Fail |
| P3-06 | Task input/cancel | Where task accepts input/cancel, action works and persists after reload. | [ ] Pass [x] Fail |
| P3-07 | Summary/badges | Workspace summary/approvals/active task badges reflect backend state. | [ ] Pass [ ] Fail |

### C. Sign-off

- **User physical verification:** [ ] Passed [x] Failed (partial - P3-01..P3-03 passed; P3-04..P3-06 failed; P3-07 pending)
- **Signed off by:** User
- **Date:** 2026-11-29
- **Notes/issues:** User reported P3-01/02/03 working; P3-04/05/06 failed. User will redesign P3-04/05/06 and implement design changes before re-verification. P3-07 not yet signed off. Step 3 remains incomplete pending redesign/fixes and full physical sign-off. External mail/calendar side effects intentionally deferred to Steps 7/8; approvals record deferred outcome_unknown result.



