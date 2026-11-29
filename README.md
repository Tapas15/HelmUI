<div align="center">

# Helm

**Cross-device workspace UI â€” one React codebase, packaged for Web, Desktop, and Mobile, with optional CopilotKit AI.**

<p>
  <a href="#-quick-start-runnable"><img alt="Quick Start" src="https://img.shields.io/badge/Quick_Start-runnable-2ea44f?style=for-the-badge"></a>
  <a href="#-technology-used"><img alt="Stack" src="https://img.shields.io/badge/Stack-React%20%7C%20Tauri%20%7C%20Capacitor-0A66C2?style=for-the-badge"></a>
  <a href="#-known-dev-issues--fixes"><img alt="Troubleshooting" src="https://img.shields.io/badge/Troubleshooting-included-f59e0b?style=for-the-badge"></a>
</p>

<p>
  <sub>Fresh implementation inspired by OpenMuse product flow. <strong>No OpenMuse source code copied.</strong></sub>
</p>

</div>

---

## ðŸ“š Table of Contents

- [ðŸš€ Quick Start (Runnable)](#-quick-start-runnable)
- [âš™ï¸ Backend Setup (Step 0 from Plan_Backend.md)](#-backend-setup-step-0-from-plan_backendmd)
- [ðŸ§° Technology Used](#-technology-used)
- [ðŸ—ï¸ Best-Fit Architecture](#-best-fit-architecture)
- [âœ… Prerequisites](#-prerequisites)
- [ðŸ“¦ Install](#-install)
- [ðŸ’» Run (Development)](#-run-development)
- [ðŸ–¥ï¸ Desktop (Tauri)](#-desktop-tauri)
- [ðŸ“± Mobile (Capacitor)](#-mobile-capacitor)
- [ðŸ¤– CopilotKit Setup](#-copilotkit-setup)
- [ðŸŽ¨ Cross-Device UI](#-cross-device-ui)
- [ðŸ› ï¸ Known Dev Issues & Fixes](#-known-dev-issues--fixes)
- [âš ï¸ Caveats](#-caveats)

---

## ðŸš€ Quick Start (Runnable)

> [!TIP]
> Run commands from the **repo root** unless noted. The API should be started from `apps/api` so `apps/api/.env` loads reliably.

### 1. Install dependencies

```powershell
cd C:\Users\Tapas\Documents\projects\Dubai_competetion_projects\experiment\new_29_2026\HelmUI
pnpm install
```

### 2. Configure API env

```powershell
Copy-Item apps\api\.env.example apps\api\.env
# Edit apps/api/.env and set one AI provider:
# Kilo/OpenAI-compatible: LLM_API_KEY, LLM_BASE_URL, LLM_MODEL
# OpenAI: OPENAI_API_KEY, OPENAI_MODEL
```

### 3. Start Postgres

```powershell
docker compose up -d postgres
```

### 4. Run API (Terminal 1)

```powershell
cd C:\Users\Tapas\Documents\projects\Dubai_competetion_projects\experiment\new_29_2026\HelmUI\apps\api
$env:DATABASE_URL="postgres://helm:helm@localhost:5432/helm"
$env:PORT="8787"
$env:NODE_ENV="development"
$env:CORS_ORIGIN="http://localhost:5173"
pnpm dev
```

Wait for: `[helm-api] listening on http://localhost:8787`

### 5. Run Web (Terminal 2)

```powershell
cd C:\Users\Tapas\Documents\projects\Dubai_competetion_projects\experiment\new_29_2026\HelmUI
pnpm dev:web
```

### 6. Verify

```powershell
Invoke-RestMethod http://localhost:8787/api/chat
```

Expected: `configured:true` with your selected `model` and `provider`.

Open web app: `http://localhost:5173`

### Optional: run both from repo root

```powershell
pnpm dev
```

> [!NOTE]
> If using `pnpm dev`, confirm the API process loaded `apps/api/.env`. If chat returns scripted "AI provider is not configured", restart API from `apps/api` using Step 4.

<table>
  <tr>
    <th>Service</th>
    <th>URL</th>
    <th>Notes</th>
  </tr>
  <tr>
    <td><strong>Web app</strong></td>
    <td><code>http://localhost:5173</code></td>
    <td>Vite dev server, LAN-accessible for mobile testing</td>
  </tr>
  <tr>
    <td><strong>API health</strong></td>
    <td><code>http://localhost:8787/health</code></td>
    <td>Confirms API is running</td>
  </tr>
  <tr>
    <td><strong>API chat config</strong></td>
    <td><code>http://localhost:8787/api/chat</code></td>
    <td>Shows configured/model/provider</td>
  </tr>
  <tr>
    <td><strong>Copilot runtime</strong></td>
    <td><code>http://localhost:8787/api/copilotkit</code></td>
    <td>Requires configured AI provider key</td>
  </tr>
</table>

---

## âš™ï¸ Backend Setup (Step 0 from Plan_Backend.md)

Use this before implementing backend APIs from `plan_backend.md`.

### Prerequisites

| Requirement | Recommended | Purpose |
|---|---|---|
| Node.js | 22.x LTS (min 20.19+) | API runtime |
| pnpm | 10.x | Workspace install/scripts |
| Docker Desktop | Latest | Postgres/Redis/object store for backend dev |
| Git | Latest | Source control |

### Install

```powershell
# Repo root
pnpm install

# Backend only (optional)
pnpm --filter @helm/api install
```

### Configure env

```powershell
Copy-Item apps\api\.env.example apps\api\.env
```

Minimum current backend env (`apps/api/.env`):

```env
PORT=8787
# AI: use OPENAI_* or an OpenAI-compatible provider via LLM_*
OPENAI_API_KEY=
OPENAI_BASE_URL=
OPENAI_MODEL=gpt-4o-mini
LLM_API_KEY=
LLM_BASE_URL=
LLM_MODEL=
```

Planned backend env (add as backend features are implemented):

```env
NODE_ENV=development
DATABASE_URL=postgres://helm:helm@localhost:5432/helm
REDIS_URL=redis://localhost:6379
SESSION_SECRET=replace-with-long-random-secret
CORS_ORIGIN=http://localhost:5173
OBJECT_STORE_ENDPOINT=http://localhost:9000
OBJECT_STORE_BUCKET=helm
OBJECT_STORE_ACCESS_KEY=minio
OBJECT_STORE_SECRET_KEY=minio123
```

> [!CAUTION]
> Do not commit `.env` files or secrets. Keep `.env.example` safe and non-sensitive.

### Backend skeleton dependencies (when implementing Step 0)

```powershell
pnpm --filter @helm/api add zod pino pino-pretty dotenv
# DB (choose one when starting Â§1+ persistence)
pnpm --filter @helm/api add drizzle-orm pg
pnpm --filter @helm/api add -D drizzle-kit @types/pg
```

### Run

```powershell
# API only
pnpm dev:api

# Web + API
pnpm dev
```

### Build

```powershell
# Build all workspaces (api + web)
pnpm build

# Build individually
pnpm --filter @helm/api build
pnpm --filter @helm/web build
```

### Restart API (stop 8787, rebuild, run)

Use this when you change `apps/api/.env`, AI provider config, or backend code and need a clean restart:

```powershell
# stop existing API on 8787 (if any)
Get-NetTCPConnection -LocalPort 8787 -State Listen -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -Unique |
  ForEach-Object { Stop-Process -Id $_ -Force }

cd C:\Users\Tapas\Documents\projects\Dubai_competetion_projects\experiment\new_29_2026\HelmUI\apps\api
$env:DATABASE_URL="postgres://helm:helm@localhost:5432/helm"
$env:PORT="8787"
$env:NODE_ENV="development"
$env:CORS_ORIGIN="http://localhost:5173"
pnpm build
node dist/index.js
```

Verify in another terminal:

```powershell
Invoke-RestMethod http://localhost:8787/api/chat
```

Expected when configured: `configured:true` with your selected `model`/`provider`.

### Verify

- `http://localhost:8787/health` â†’ `{ "ok": true, "service": "helm-api" }`
- `GET http://localhost:8787/api/chat` â†’ `{ "configured": false|true, "model": "..." }`
- `http://localhost:5173` loads the web app.

### Step 0 exit checklist

- [ ] `pnpm install` completes.
- [ ] `apps/api/.env` exists.
- [ ] `pnpm dev:api` starts.
- [ ] `/health` responds OK.
- [ ] Before Â§1 APIs: DB/migrations, Zod env validation, request ID, error envelope, auth/owner-scope middleware scaffolded.

---

## ðŸ§° Technology Used

<table>
  <thead>
    <tr>
      <th align="left">Area</th>
      <th align="left">Technology</th>
      <th align="left">Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Monorepo</td>
      <td><strong>pnpm workspaces</strong> (<code>pnpm@10.15.0</code>)</td>
      <td>Manage <code>apps/*</code> and <code>packages/*</code> in one repo.</td>
    </tr>
    <tr>
      <td>Web frontend</td>
      <td><strong>React 19</strong>, <strong>TypeScript 5.9</strong>, <strong>Vite 7</strong></td>
      <td>Single responsive UI codebase for all devices.</td>
    </tr>
    <tr>
      <td>UI / rendering</td>
      <td><strong>lucide-react</strong>, <strong>markdown-it</strong>, custom CSS</td>
      <td>Icons, markdown rendering, responsive/safe-area styling.</td>
    </tr>
    <tr>
      <td>Interactive AI</td>
      <td><strong>CopilotKit</strong> (<code>@copilotkit/react-core</code>, <code>@copilotkit/react-ui</code>)</td>
      <td>In-app assistant UI, readable context, frontend actions.</td>
    </tr>
    <tr>
      <td>AI runtime / API</td>
      <td><strong>@copilotkit/runtime</strong>, <strong>Express 4</strong>, <strong>OpenAI SDK</strong>, <strong>cors</strong>, <strong>dotenv</strong>, <strong>tsx</strong></td>
      <td><code>/api/copilotkit</code> endpoint connecting UI to LLM.</td>
    </tr>
    <tr>
      <td>Desktop packaging</td>
      <td><strong>Tauri v2</strong> + <strong>Rust/Cargo</strong></td>
      <td>Native desktop shell for Windows, macOS, Linux.</td>
    </tr>
    <tr>
      <td>Mobile packaging</td>
      <td><strong>Capacitor 7</strong></td>
      <td>Native mobile wrapper for Android and iPhone using the same web build.</td>
    </tr>
    <tr>
      <td>Device adaptation</td>
      <td><strong>DeviceProvider</strong> + responsive CSS</td>
      <td>Mobile/tablet/desktop layout behavior from one codebase.</td>
    </tr>
  </tbody>
</table>

---

## ðŸ—ï¸ Best-Fit Architecture

```text
helm/
â”œâ”€ apps/
â”‚  â”œâ”€ web/       # React + Vite UI (shared across devices)
â”‚  â”œâ”€ api/       # CopilotKit runtime endpoint (Express)
â”‚  â”œâ”€ desktop/   # Tauri v2 native shell
â”‚  â””â”€ mobile/    # Capacitor Android/iOS wrapper
â”œâ”€ packages/     # Shared packages (future)
â””â”€ pnpm-workspace.yaml
```

| Layer | Choice | Why |
|---|---|---|
| **Shared UI** | `apps/web` (React 19 + Vite + TS) | One UI codebase to modify for all devices. |
| **Desktop** | `apps/desktop` (Tauri v2) | Small, native Windows/macOS/Linux shell. |
| **Mobile** | `apps/mobile` (Capacitor) | Android/iOS WebView wrapper with native plugin path. |
| **AI runtime** | `apps/api` (CopilotKit + Express) | Real interactive assistant; frontend uses `/api/copilotkit`. |
| **Package manager** | pnpm workspaces | Fast, monorepo-friendly. |

> [!NOTE]
> OpenMuse was studied for product flow only. This is a fresh implementation and packaging layout.

---

## âœ… Prerequisites

| Requirement | Recommended | Used for |
|---|---:|---|
| **Node.js** | 22.x LTS (min 20.19+) | Web, API, tooling |
| **pnpm** | 10.x | Workspace installs/scripts |
| **Rust + Cargo** | Latest stable via `rustup` | Tauri desktop builds |
| **Android Studio + SDK** | Latest stable | Android builds/emulator |
| **Xcode** | Latest stable (macOS only) | iOS/macOS builds & signing |
| **Apple Developer account** | Active | iOS/macOS signing/distribution |

---

## ðŸ“¦ Install

```powershell
cd C:\Users\Tapas\Documents\projects\Dubai_competetion_projects\experiment\helm
pnpm install
Copy-Item apps\api\.env.example apps\api\.env
# Set OPENAI_API_KEY in apps/api/.env for CopilotKit
```

<details>
<summary><strong>If install was interrupted or filtered</strong></summary>

```powershell
pnpm install
pnpm --filter @helm/web install
pnpm --filter @helm/api install
```

</details>

---

## ðŸ’» Run (Development)

```powershell
pnpm dev          # web + api
# or
pnpm dev:web
pnpm dev:api
```

| Command | What it runs |
|---|---|
| `pnpm dev` | Web + API in parallel |
| `pnpm dev:web` | Vite web app only |
| `pnpm dev:api` | CopilotKit/Express API only |

> [!IMPORTANT]
> The web UI is designed to load even when Copilot runtime is unavailable. The Copilot popup enables when `/api/copilotkit` is reachable.

---

## ðŸ–¥ï¸ Desktop (Tauri)

```powershell
pnpm desktop:dev
pnpm desktop:build
```

- **Dev:** runs Tauri shell with web dev server.
- **Build:** produces native installers/bundles in Tauri target directories.
- **OS note:** build Windows on Windows, macOS on macOS, Linux on Linux (or use CI).

---

## ðŸ“± Mobile (Capacitor)

```powershell
pnpm --filter @helm/mobile cap:add:android   # first time
pnpm --filter @helm/mobile cap:add:ios       # first time, macOS only
pnpm mobile:sync
pnpm mobile:android
pnpm mobile:ios
```

> [!NOTE]
> Capacitor `webDir` points to `apps/web/dist`, so mobile ships the same Helm UI.

---

## ðŸ¤– CopilotKit Setup

1. Create env file:
   ```powershell
   Copy-Item apps\api\.env.example apps\api\.env
   ```
2. Set `OPENAI_API_KEY` in `apps/api/.env`.
3. Start API: `pnpm dev:api`.
4. Start web: `pnpm dev:web`.

| Setting | Value |
|---|---|
| Frontend packages | `@copilotkit/react-core`, `@copilotkit/react-ui` |
| Runtime package | `@copilotkit/runtime` |
| Default dev endpoint | `/api/copilotkit` (proxied to local API) |
| Override endpoint | `VITE_COPILOT_RUNTIME_URL` |

---

## ðŸŽ¨ Cross-Device UI

The UI is modified from one place:

- `apps/web/src/device.tsx` â€” detects `mobile/tablet/desktop`.
- `apps/web/src/styles.css` â€” responsive layout and safe-area behavior.
- `apps/web/src/*` components â€” shared screens and interactions.

> [!TIP]
> Prefer changing shared components/CSS before adding device-specific forks.

---

## ðŸ› ï¸ Known Dev Issues & Fixes

<details open>
<summary><strong>Common errors and solutions</strong></summary>

<br/>

| Symptom | Likely cause | Fix |
|---|---|---|
| `Failed to resolve import "@copilotkit/react-core"` / `@copilotkit/react-ui` | Dependencies missing/not linked | Run `pnpm install` at repo root. If needed: `pnpm --filter @helm/web add @copilotkit/react-core @copilotkit/react-ui`. |
| `Cannot find package 'dotenv'` in `apps/api` | API deps missing | Run `pnpm install`, or `pnpm --filter @helm/api add dotenv express cors openai @copilotkit/runtime tsx`. |
| Copilot popup not visible | Runtime unreachable or no API key | Set `OPENAI_API_KEY` in `apps/api/.env`; confirm `http://localhost:8787/api/copilotkit`. UI still loads without runtime. |
| `Expected 1-2 arguments, but got 3` in API handler | CopilotKit handler signature mismatch | Use `return handler(req, res);` in `apps/api/src/index.ts`. |
| `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL` / missing node_modules | Interrupted or filtered install | Run full `pnpm install` from repo root. |
| Vite/PostCSS parse error with odd leading character | UTF-8 BOM in file | Re-save file as UTF-8 without BOM. |
| Vite build/dev hangs or times out | Stale Node/Vite process or env issue | Stop Node processes, retry `pnpm install`, then `pnpm --filter @helm/web dev` or `build`. |

</details>

---

## âœ¨ Redesign & fixes

Same product, same screens and the same flow as the original (Chat first; Chat, Activity, Ideas, Goals, Apps). What changed:

| Area | What changed |
|---|---|
| **Look** | New calm palette (warm sand + teal), friendlier type (Plus Jakarta Sans), larger text and tap targets, labelled navigation. All colours are tokens in `apps/web/src/styles.css`. |
| **Layout** | On wide screens the same destinations and side chats sit in a sidebar; phones keep the bottom navigation. |
| **Real AI chat** | The main chat uses a real model with tools (`ai.ts`, `agent.ts`) built on the app's existing functions: read/search mail, draft email, propose event, create goal, track a website, remember, open a screen. Emails and calendar changes always become an approval card first. |
| **AI providers** | Picks automatically: Claude (when hosted as a Claude artifact), OpenAI via `POST /api/chat` (set `OPENAI_API_KEY` in `apps/api/.env`), or the original scripted replies. |
| **Approvals do things** | Approving an event adds it to the calendar; approving an email marks it sent (sample workspace until Gmail is connected). |
| **Performance** | CopilotKit loads only when its runtime is usable: main bundle 4.06 MB â†’ ~430 KB. `pnpm --filter @helm/web build:static` builds a host-anywhere version. |
| **Fixes** | No blocking 503 banner without an API key; Copilot bubble no longer covers the mobile nav; "$1,000" text; duplicate status card. |

---

## âš ï¸ Caveats

> [!WARNING]
> **Platform build requirements**
> - iOS/macOS packaging requires macOS + Xcode + Apple signing.
> - Windows/Linux native builds should be done on their OS or CI runners.

> [!IMPORTANT]
> **Runtime & data**
> - CopilotKit requires a reachable runtime endpoint and `OPENAI_API_KEY`.
> - Current workspace data is local/mock; real cross-device sync needs backend auth + database.

> [!CAUTION]
> **Native capabilities**
> - Camera, push notifications, deep file access, background tasks etc. require Capacitor/Tauri plugins and per-platform testing.

---

<div align="center">
  <sub>Helm monorepo â€” built for cross-device iteration from a single UI codebase.</sub>
</div>





Read implement.md.
