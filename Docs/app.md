# Future Apps Integration (Helm)

> Status: planning/reference only. Gmail + Google Calendar are the only Composio connectors implemented/signed off (Step 6/7/8). Other apps are future work.

## Current implemented connectors

| Provider | Kind | Status | Notes |
|---|---|---|---|
| `google-gmail` | Composio | ✅ implemented | Mail sync/read/draft; send only via Step 3 approved action |
| `google-calendar` | Composio | ✅ implemented | Calendar sync/read; create/update/delete only via Step 3 approved action |
| `computer` | local | ✅ implemented | Local runtime/browser/desktop |

## Why only Gmail and Calendar show today

Helm UI shows only what the backend exposes. The backend catalog is intentionally limited in:
- `apps/api/src/lib/connectors.ts` (`CATALOG`, toolkit mapping, auth-config mapping)
- `apps/api/src/routes/connections.ts` (provider schema/start/callback handling)
- `apps/api/src/config/env.ts` (per-app auth config env vars)

Composio may support many apps, but Helm only lists apps it has catalog + config + safe handling for.

## How to add a new Composio app (future)

1. **Composio setup (per app)**
   - Create/enable the app toolkit auth config in Composio.
   - Configure OAuth/scopes/redirect for that app.
   - Copy the app's auth config ID (one per app/toolkit config).

2. **Helm config (per app)**
   - Add env var for auth config ID (example pattern: `COMPOSIO_<APP>_AUTH_CONFIG_ID`).
   - Add provider mapping in `apps/api/src/config/env.ts`.
   - Add catalog entry in `apps/api/src/lib/connectors.ts` (provider id, name, toolkit, capabilities, description).
   - Add provider to schema/allowlist in `apps/api/src/routes/connections.ts`.
   - Keep secrets in env only; never commit.

3. **Product behavior (per app)**
   - Define read vs write capabilities.
   - Route external side effects through Step 3 approval/idempotency/audit.
   - Add normalized Helm API/domain model before wiring UI.
   - Add smoke tests + `test.md`/`appprove.md` evidence before sign-off.

4. **Scale cleanly (recommended refactor)**
   - Move to a data-driven provider registry (provider -> toolkit, authConfigId env, scopes, capabilities, risk).
   - Avoid adding one-off env/code paths per app where possible.
   - Keep deep sync/action handlers per app only where domain behavior differs.

## Candidate apps (Personal + Professional)

### Core (recommended first)
- Google Drive (files/library/vault)
- Google Contacts (people/contacts)
- Microsoft 365 (Outlook mail/calendar, OneDrive, Teams)
- Slack (team communication/check-ins)
- Notion (projects/plans/tasks/journal/learning/templates)
- WhatsApp (personal/professional messaging)

### Business / operations
- HubSpot or Pipedrive (contacts/pipeline)
- QuickBooks or Xero (finance)
- Stripe (payments/finance)
- DocuSign (vault/contracts)

### Personal / life
- Google Fit / Apple Health (wellness)
- Zoom / Google Meet (meetings)
- Dropbox (files)

## Positioning note

Prefer fewer certified deep connectors over many shallow connectors. Each certified connector should have clear scopes, owner-scoped storage, approval-gated side effects, and audit evidence.
