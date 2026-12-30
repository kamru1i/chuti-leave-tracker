<div align="center">

# Chuti — Role-Based Leave Tracker & Attendance Platform

**An offline-first full-stack Employee Leave Management & Attendance platform built with Next.js 16, React 19, TypeScript, Supabase, and Tauri v2.**  
Showcases multi-tier role-based approval workflows, half-yearly & year-end leave settlement splits, IndexedDB delta-sync resilience, Web Push notifications, and cross-platform native desktop packaging for Windows and macOS.

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5.3-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16.5.3" />
  <img src="https://img.shields.io/badge/React-19.3.1-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19.3.1" />
  <img src="https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6.0.3" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.3.5" />
  <img src="https://img.shields.io/badge/Supabase-2.121.0-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase 2.121.0" />
  <img src="https://img.shields.io/badge/Tauri-2.13.1-FFC131?style=flat-square&logo=tauri&logoColor=24292F" alt="Tauri 2.13.1" />
  <img src="https://img.shields.io/badge/Hosted_on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Hosted on Vercel" />
  <img src="https://img.shields.io/badge/npm_audit_(prod)-0_high_%7C_0_critical-2EA043?style=flat-square&logo=npm&logoColor=white" alt="npm audit production: 0 high, 0 critical" />
</p>

<p>
  <strong><a href="https://chuti-kamru1i.vercel.app">Live App</a></strong> &nbsp;·&nbsp;
  <strong><a href="https://github.com/kamru1i/chuti-leave-tracker/releases">Desktop Releases (Windows &amp; macOS)</a></strong> &nbsp;·&nbsp;
  <strong><a href="#project-overview--system-architecture">Architecture</a></strong> &nbsp;·&nbsp;
  <strong><a href="#backend-api-reference">API Reference</a></strong>
</p>

</div>

---

<div align="center">
  <img src="./docs/preview.png" alt="Chuti Leave Tracker live login preview on Vercel" width="100%" />
  <br />
  <sub><em>Live production deployment (<code>chuti-kamru1i.vercel.app</code>) — codename authentication, admin-assisted password reset, and auto-resolved native desktop downloads.</em></sub>
</div>

<br />

> **30-Second Reviewer Walkthrough**
> 1. **Visit the [Live App](https://chuti-kamru1i.vercel.app)** to inspect the dark glassmorphic login experience, codename auto-uppercasing, password visibility toggle, and responsive layout.
> 2. **Click `Forgot Password?`** to test the admin-assisted password reset modal (`POST /api/forgot-password` with IP-based sliding-window rate limiting and live validation).
> 3. **Inspect the Desktop Installer Cards** on the login screen (dynamically resolved from GitHub Releases) or download native `.exe` / `.dmg` binaries directly from **[Releases](https://github.com/kamru1i/chuti-leave-tracker/releases)**.
> 4. **Note on Private Staff Access:** Chuti is an internal corporate leave tracker backed by Supabase Auth & PostgreSQL RLS; public demo credentials are intentionally omitted. Reviewers can inspect all role-based flows (Staff, Supervisor, Admin), settlement math, and API handlers directly in this repository or spin up a local Supabase instance using [`supabase/schema.sql`](./supabase/schema.sql).

---

## Table of Contents

- [Project Overview & System Architecture](#project-overview--system-architecture)
- [Frontend Capabilities & Application Routes](#frontend-capabilities--application-routes)
  - [Key Features](#key-features)
  - [Application Routes](#application-routes)
  - [Performance & Security Highlights](#performance--security-highlights)
- [Backend API Reference](#backend-api-reference)
  - [API Endpoints](#api-endpoints)
  - [Request Body Parameters](#request-body-parameters)
  - [Example JSON Responses](#example-json-responses)
  - [Backend Security, Database & Engineering Highlights](#backend-security-database--engineering-highlights)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Development Setup](#local-development-setup)
  - [Environment Variables](#environment-variables)
- [CI/CD & Deployment](#cicd--deployment)
- [Author](#author)

---

## Project Overview & System Architecture

Organizations tracking mixed leave policies—**Full Leave**, **Short Leave** (minute-accurate shift deltas), **Overtime**, **Government Holiday** choices (*Get Paid* vs. *Reserve*), and **Eid Quotas**—frequently rely on brittle spreadsheets that break under concurrent edits, multi-level approvals, and half-yearly carry-forward settlements.

**Chuti** replaces manual tracking with a single full-stack platform that delivers:
- **Role-Based Operations (`user`, `supervisor`, `admin`)** enforced both in UI workflows and in PostgreSQL Row-Level Security (RLS) policies + `SECURITY DEFINER` RPCs.
- **Offline-First Resilience** using an IndexedDB cache/mutation queue (`offlineSync.ts`), incremental delta synchronization (`updated_at`), soft-delete propagation (`deleted_at`), and a GET-only PWA Service Worker (`sw.js`).
- **Unified Web + Native Desktop Distribution** from one codebase: Vercel hosts the Next.js App Router web app & API routes, while Tauri v2 packages the static export into signed Windows and macOS apps with native tray controls, OS notifications, native file save dialogs, and auto-updates.

```mermaid
flowchart LR
  subgraph Client["Client Layer (Single Codebase)"]
    Web["Web / PWA Client (Next.js 16 + React 19 + sw.js)"]
    Desktop["Tauri v2 Desktop App (Rust + Tray + OS Push)"]
    IDB["IndexedDB Store (Cache & Offline Queue)"]
    Web <--> IDB
    Desktop <--> IDB
  end

  subgraph Vercel["Vercel Platform (Serverless & Edge)"]
    Routes["Next.js App Router (/, /login)"]
    API["API Route Handlers (/api/resolve-email, /api/forgot-password, /api/send-push)"]
    WebPush["Web Push Engine (web-push v4 + VAPID)"]
    API --> WebPush
  end

  subgraph Supabase["Supabase Platform"]
    Auth["Supabase Auth (JWT)"]
    DB["PostgreSQL + RLS + RPCs (5 Core Tables)"]
    RT["Realtime Replication & Desktop Broadcast"]
  end

  subgraph CICD["CI/CD Pipelines"]
    VercelCI["Vercel Auto-Deploy (main -> Prod, PR -> Preview)"]
    GHA["GitHub Actions Matrix (Windows x64, macOS x64/arm64)"]
  end

  Web --> Routes
  Web --> API
  Desktop --> API
  Web <--> Auth
  Desktop <--> Auth
  Web <--> DB
  Desktop <--> DB
  API --> DB
  API --> RT
  RT -.->|"os-push & live tables"| Desktop
  RT -.->|"live table updates"| Web
  WebPush -.->|"Browser Push"| Web
  VercelCI --> Vercel
  GHA --> Desktop
```

---

## Frontend Capabilities & Application Routes

### Key Features

| Area | Capabilities | Engineering Highlights |
| :--- | :--- | :--- |
| **Staff Dashboard** | Submit **Full Leave** (bulk up to 10 dates), **Short Leave** (auto-calculated from shift sign-in/out), and **Overtime**; request full/partial leave adjustments; filter by year/category/date range; submit **Govt Holiday** choices (*Get Paid* vs. *Reserve*) | Shared `bulk_id` groups multi-date entries; live quota & deduction preview (`LeaveUsageSummary`); local timezone-safe date handling (`getLocalDateString`) & calendar roundtrip validation (`validator.ts`) |
| **Supervisor Verification** | Review assigned supervisees' pending leave & bulk packages; one-click **Approve** or **Needs Review** with revision reason feedback loop | Hierarchical status pipeline (`pending_supervisor` → `approved_by_supervisor` → `approved` / `needs_review`); scoped supervisor routing via `supervisor_ids[]` |
| **Admin Control Center** | Master staff summary table with live balances; create/delete accounts & reset credentials; per-staff policy toggles (`needs_supervisor_approval`, `allow_overtime`, `allow_reserve`, eligibility flags); direct leave entry, edit, and instant adjustment; global H1/H2/Eid/Govt Holiday configuration | `O(1)` `Map`-indexed profile lookups across tables and modals; parallel Supabase fetches (`Promise.all`); batch short-leave-to-full-leave conversion; discriminated-union notification center (`AdminLeaveApprovalModal`) |
| **Leave Settlements Engine** | Half-yearly (`H1`, `H2`) & instant (`Govt Holiday`, `Eid-ul-Fitr`, `Eid-ul-Adha`) settlement broadcasts; 3-way split allocation (**Carry Forward**, **Cash Payment**, **Adjust Outstanding Leaves**); deficit resolution (Salary Deduction, H2 / Next-Year H1 offset, Reserve offset) & manual carry-forward override | Live balance math accounting for working hours (`formatDaysAndHours`, `calculateHalfYearlyOfficeLeave`); strict allocation validation bar; transactional bulk upsert (`leave_settlements`) |
| **Offline-First PWA & Delta Sync** | Full offline read cache, queued leave/delete operations while disconnected, automatic reconnect sync with status toasts, resilient offline session recovery | IndexedDB wrapper (`offlineSync.ts`) with guaranteed transaction settlement & connection cleanup; incremental delta sync (`.gte('updated_at', lastSyncedAt)`); GET-only Service Worker (`sw.js`) disabled cleanly inside Tauri |
| **Native Desktop App (Tauri v2)** | System tray background persistence (`Open Chuti` / `Close Chuti` / `Exit`), macOS dynamic Dock visibility (`Accessory` ↔ `Regular`), Windows double-click restore, native OS notifications, native save dialogs, signed auto-updater | Rust backend (`src-tauri/src/lib.rs`) free of panicking `.unwrap()` calls; `scripts/build-tauri.js` safely swaps API routes for static export; Supabase Realtime broadcast listener (`useDesktopNotifications`) |
| **Reporting & Exports** | Personal leave statements, Admin Master Staff Report, Holiday Response Report (Paid vs. Reserve), and Settlements Report in **Excel (`.xls`)** and **PDF** | Escaped HTML table generation (`escapeHtml`), Blob URL revocation (`URL.revokeObjectURL`) to prevent memory leaks, iframe-based print flow (popup-blocker safe), and Tauri native file save via `@tauri-apps/plugin-dialog` & `plugin-fs` |

### Application Routes

| Route | Layout | Access | Description |
| :--- | :--- | :--- | :--- |
| `/` | Root (`layout.tsx`) | Public Gate → Protected Dashboard | Renders the codename login screen when unauthenticated; once authenticated via Supabase Auth, renders the role-aware **Staff**, **Supervisor**, or **Admin** dashboard with skeleton loading states and slide-over/glassmorphic modals. |
| `/login` | Root (`layout.tsx`) | Public (redirects to `/`) | Direct visits to `/login` redirect cleanly to `/` (`router.replace('/')`), where the unified `LoginPage` component handles codename-to-email resolution, password login, Forgot Password modal, and desktop download cards. |
| `/api/resolve-email` | Serverless Route | Public (Rate-Limited) | Resolves a staff codename (username) to its registered Supabase Auth email via a service-role RPC. |
| `/api/forgot-password` | Serverless Route | Public (Rate-Limited) | Marks a user's profile as pending password reset and notifies admins via Web Push & Tauri Realtime broadcast. |
| `/api/send-push` | Serverless Route | Protected (Bearer JWT) | Dispatches Web Push notifications and Tauri desktop broadcasts to specific user IDs or role groups (`admins`, `supervisors`). |

*(Runtime failures across the App Router tree are caught by [`src/app/error.tsx`](./src/app/error.tsx) with recovery retry and home navigation actions.)*

### Performance & Security Highlights

- **Verified Production Build (`npm run build` — Next.js `16.5.3` Turbopack):**
  - Compiled in **`3.7s`**, TypeScript `6.0.3` strict check (`npx tsc --noEmit`) passed with **`0` errors**, ESLint `10.17.0` passed with **`0` errors / `0` warnings**, static prerender completed in **`470ms`**.
  - Client JS bundle: **`18` chunks**, **`1,354.1 KB` raw / `359.8 KB` total gzipped** (largest chunk: `469.2 KB` raw / **`95.1 KB` gzipped**).
  - Tauri static export (`npm run build:tauri`): compiled cleanly to `out/` in **`7.8s`**.
- **Client & Session Security:**
  - Enforces a **7-day session expiry window** (`session_start_time` / `last_access_time`) and a persistent **10-minute first-login password change deadline** (survives reloads via `localStorage`).
  - All user-supplied values in Excel/PDF export templates pass through `escapeHtml()`.
  - Vercel production deployment serves **`Strict-Transport-Security`** (`max-age=63072000; includeSubDomains; preload`), **`X-Frame-Options: DENY`**, **`X-Content-Type-Options: nosniff`**, and **`Referrer-Policy: strict-origin-when-cross-origin`**.
- **State & Rendering Efficiency:**
  - Memoized `DashboardContext` provider (`DashboardContext.tsx`), `O(1)` `Map` lookups in derived state & approval panels, `Promise.all` parallel data fetching, and single-run-per-session cache purging.

---

## Backend API Reference

All API endpoints are Next.js Route Handlers under `src/app/api/`, deployed as Vercel Serverless Functions and shared with the Tauri desktop app via `getApiUrl()`. Every endpoint supports `OPTIONS` CORS preflight (`204 No Content`).

### API Endpoints

| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/resolve-email` | Public (10 req/min per IP) | Maps a staff codename (`username`) to its registered Supabase email via `get_user_email_by_username` RPC (`service_role`). | `200`, `400`, `429`, `500` |
| `POST` | `/api/forgot-password` | Public (5 req/min per IP) | Sets `profiles.password_reset_status = 'pending'` for a valid codename and alerts admins via Web Push + Tauri `os-push` broadcast. | `200`, `400`, `404`, `429`, `500` |
| `POST` | `/api/send-push` | Bearer Supabase JWT | Verifies caller JWT, resolves target IDs & role tokens (`admins`, `supervisors`), broadcasts `os-push` to Tauri desktop clients, sends VAPID Web Push, and auto-purges expired (`404`/`410`) subscriptions. | `200`, `400`, `401`, `429`, `500` |
| `OPTIONS` | `/api/*` | Public | Returns CORS preflight headers (`GET, POST, OPTIONS, DELETE`). | `204` |

### Request Body Parameters

*(All endpoints accept `Content-Type: application/json` payloads; no GET query-string endpoints are exposed.)*

| Endpoint | Field | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/resolve-email` | `username` | `string` | Yes | Employee codename (trimmed; case-insensitive lookup). |
| `/api/forgot-password` | `username` | `string` | Yes | Employee codename (trimmed & uppercased) requesting admin password reset. |
| `/api/send-push` | `userIds` | `string[]` | Yes | Array of recipient UUIDs and/or special role keywords (`"admins"`, `"supervisors"`). |
| `/api/send-push` | `title` | `string` | Yes | Non-empty notification heading. |
| `/api/send-push` | `body` | `string` | Yes | Non-empty notification message body. |
| `/api/send-push` | `url` | `string` | No (default `"/"`) | Target navigation path when the browser push notification is clicked. |
| `/api/send-push` | `tag` | `string` | No (default `"chuti-alert"`) | Optional browser notification grouping tag. |

### Example JSON Responses

**`POST /api/resolve-email` — `200 OK`**
```json
{
  "email": "staff@example.com"
}
```

**`POST /api/send-push` — `200 OK`**
```json
{
  "success": true,
  "sentCount": 2,
  "totalCount": 2
}
```

**`POST /api/forgot-password` — `200 OK`**
```json
{
  "success": true
}
```

**`400 Bad Request` (Invalid or missing payload)**
```json
{
  "error": "Username is required"
}
```

**`401 Unauthorized` (Missing or invalid Supabase JWT on `/api/send-push`)**
```json
{
  "error": "Unauthorized: Invalid token"
}
```

**`404 Not Found` (Unknown codename on `/api/forgot-password`)**
```json
{
  "error": "Username (codename) not found"
}
```

**`429 Too Many Requests` (Sliding-window rate limit exceeded)**
```json
{
  "error": "Too many login attempts. Please wait a minute and try again."
}
```

### Backend Security, Database & Engineering Highlights

- **Bounded Sliding-Window Rate Limiting ([`apiUtils.ts`](./src/app/api/_lib/apiUtils.ts)):** Protects `/api/resolve-email` (10 req/min/IP), `/api/forgot-password` (5 req/min/IP), and `/api/send-push` (1 req/5s per regular `user`; `admin` and `supervisor` roles bypass cooldown for bulk approvals), with automatic stale-key pruning above 5,000 tracked entries to prevent memory leaks.
- **Zero-Trust Auth & Clean Resource Teardown:** `/api/send-push` validates the caller's Supabase Bearer JWT via `supabaseWithAuth.auth.getUser(token)`, guards VAPID configuration, parses JSON safely without unhandled exceptions, avoids PII console logs, and removes Realtime broadcast channels in `finally` blocks.
- **PostgreSQL Schema & RLS ([`supabase/schema.sql`](./supabase/schema.sql)):** 5 core tables (`profiles`, `chuti`, `govt_holiday_responses`, `push_subscriptions`, `leave_settlements`) with Row-Level Security, partial unique indexes (`unique_user_date` where `deleted_at IS NULL`), `INTERVAL`-typed leave hours, auto-updated `updated_at` triggers for delta sync, Realtime publication on live tables, and `SECURITY DEFINER` RPCs (`create_new_user`, `delete_user_by_id`, `admin_update_user_credentials`, `admin_insert_chuti_records_bulk`, `get_user_email_by_username`, push subscription helpers).
- **Dependency Security Audit (`npm audit`):**
  - **Production runtime (`npm audit --omit=dev`):** **0 high / 0 critical** (`1` transitive moderate advisory in `baseline-browser-mapping` via `next`, non-exploitable at runtime).
  - **Full dependency tree (`npm audit`, 484 packages):** `0` direct vulnerabilities (`13` transitive advisories inside ESLint/Tauri dev tooling).

---

## Tech Stack

| Layer | Technologies & Verified Versions |
| :--- | :--- |
| **Frontend & UI** | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `6.0.3`, Tailwind CSS `4.3.5`, Lucide React `1.97.0`, React Hot Toast `2.6.1` |
| **Backend & Database** | Next.js Route Handlers (Vercel Serverless), Supabase JS `2.121.0`, PostgreSQL (RLS, Triggers, `SECURITY DEFINER` RPCs, Realtime) |
| **Offline & Messaging** | IndexedDB API (`offlineSync.ts`), Service Worker API (`sw.js`, Web App Manifest), Web Push API (`web-push` `4.0.0`, VAPID) |
| **Native Desktop** | Tauri `2.13.1` (Rust `2021` edition, `tauri-build` `2.8.1`), Tauri Plugins (`dialog` `2.9.0`, `fs` `2.8.0`, `notification` `2.8.1`, `process` `2.4.0`, `updater` `2.14.1`, `log` `2.10.2`) |
| **Quality, Monitoring & CI/CD** | ESLint `10.17.0` (`eslint-config-next` `16.5.3`), Vercel Hosting & `@vercel/speed-insights` `2.1.1`, GitHub Actions (Node `22` LTS + Rust stable matrix) |

---

## Project Structure

```text
chuti-leave-tracker/
├── .github/workflows/
│   └── tauri-build.yml               # Windows & macOS Tauri CI/CD release pipeline
├── docs/
│   └── preview.png                   # Verified 1280x900 live app preview screenshot
├── public/
│   ├── manifest.json                 # PWA manifest & app icon definitions
│   ├── sw.js                         # Network-first GET-only Service Worker + Push handler
│   └── icon-*.png / icon.svg         # PWA & web icons
├── scripts/
│   └── build-tauri.js                # Temporarily moves src/app/api for static Tauri export
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── _lib/apiUtils.ts      # Shared CORS, client IP, and bounded rate limiter
│   │   │   ├── forgot-password/      # POST password reset request + admin push/broadcast
│   │   │   ├── resolve-email/        # POST codename -> email lookup via service_role RPC
│   │   │   └── send-push/            # POST JWT-protected Web Push + Tauri broadcast
│   │   ├── login/page.tsx            # Codename login UI, Forgot Password, desktop downloads
│   │   ├── error.tsx                 # App Router error boundary
│   │   ├── globals.css               # Tailwind CSS v4 custom slate/amber/emerald theme tokens
│   │   ├── layout.tsx                # Root layout, dark/light theme bootstrap, SpeedInsights
│   │   ├── page.tsx                  # Main Dashboard container & auth gate
│   │   └── pwa-register.tsx          # Service Worker registration (auto-skipped in Tauri)
│   ├── components/
│   │   ├── modals/                   # 19 role-specific modals (leaves, approvals, settlements, staff)
│   │   ├── AdminDashboardView.tsx    # Admin master view, reports & staff drill-down
│   │   ├── AdminSettlementsPanel.tsx # Half-yearly & instant leave settlements management
│   │   ├── AppUpdater.tsx            # Tauri native in-app auto-updater prompt
│   │   ├── DashboardModals.tsx       # Centralized modal orchestration via DashboardContext
│   │   ├── LeavesRecordsTable.tsx    # Filterable leave history & action controls
│   │   ├── StaffMasterTable.tsx      # Company-wide staff leave & overtime summary table
│   │   └── UserDashboardView.tsx     # Employee dashboard, holiday banners & quota cards
│   ├── contexts/
│   │   └── DashboardContext.tsx      # Strongly typed shared dashboard context
│   ├── hooks/                        # 10 domain hooks (data/delta sync, chuti, adjustments, admin, exports, notifications)
│   ├── types/index.ts                # Shared TypeScript interfaces & domain union types
│   └── utils/                        # dashboardHelpers, offlineSync, exportHelper, validator, apiUrlHelper, webPushHelper, supabase
├── src-tauri/
│   ├── src/lib.rs                    # Tauri v2 setup, system tray, macOS Dock & plugin hooks
│   ├── capabilities/default.json     # Tauri v2 sandbox capability permissions
│   ├── Cargo.toml                    # Rust crate & Tauri plugin manifest
│   └── tauri.conf.json               # Bundle metadata, window config & signed updater endpoint
├── supabase/
│   └── schema.sql                    # Complete PostgreSQL schema, RLS policies, triggers & RPCs
├── .env.local.example                # Environment variable template
├── next.config.ts                    # Dual web (SSR/API) & Tauri (`output: 'export'`) config
└── package.json                      # Scripts & locked dependencies
```

---

## Local Development Setup

### Prerequisites

- **Node.js `22+`** (LTS) and **npm**
- A **Supabase** project (PostgreSQL + Auth + Realtime enabled)
- *(Optional — for native desktop builds)* **Rust `1.77.2+`** ([rustup.rs](https://rustup.rs/)), plus Visual Studio C++ Build Tools (Windows) or Xcode Command Line Tools (macOS)

### 1. Clone & Install

```bash
git clone https://github.com/kamru1i/chuti-leave-tracker.git
cd chuti-leave-tracker
npm install
```

### 2. Initialize Supabase Database

Open your Supabase project's **SQL Editor** and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql) to provision all tables, indexes, Row-Level Security policies, Realtime publications, triggers, and RPC functions.

### 3. Configure Environment Variables

Copy the template and populate your keys (generate VAPID keys with `npx web-push generate-vapid-keys`):

```bash
cp .env.local.example .env.local
```

#### Environment Variables

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project REST/Realtime URL (client & server) | `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public `anon` key used with RLS (client & server) | `your_supabase_anon_public_key` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` secret key (server-side API routes only; **never expose client-side**) | `your_supabase_service_role_key` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public VAPID key for browser Web Push subscription | `your_vapid_public_key` |
| `VAPID_PRIVATE_KEY` | Private VAPID key for signing Web Push payloads (server-side only) | `your_vapid_private_key` |
| `NEXT_PUBLIC_API_BASE_URL` | *(Optional)* Override remote API base URL used by production Tauri desktop builds | `https://chuti-kamru1i.vercel.app` *(default fallback in code: `https://chuti-git-main-kamrulislam2s-projects.vercel.app`)* |
| `IS_TAURI_BUILD` | *(Build flag)* Set to `true` automatically by `npm run build:tauri` to enable Next.js `output: 'export'` | `false` *(default)* |

### 4. Run & Verify Locally

```bash
# Start Next.js web development server (http://localhost:3000)
npm run dev

# Run TypeScript check & ESLint
npx tsc --noEmit
npm run lint

# Build production web app (SSR + API routes)
npm run build

# Build static export for Tauri desktop packaging
npm run build:tauri

# (Optional) Launch Tauri v2 native desktop dev window or build installer
npm run tauri dev
npm run tauri build
```

---

## CI/CD & Deployment

- **Web & Serverless API (Vercel):**
  - Connected directly to `kamru1i/chuti-leave-tracker`: pushes to `main` automatically deploy to production (**[chuti-kamru1i.vercel.app](https://chuti-kamru1i.vercel.app)**), and pull requests generate isolated Vercel Preview deployments.
  - Real-user performance telemetry is monitored with `@vercel/speed-insights`.
- **Native Desktop Releases (GitHub Actions — [`.github/workflows/tauri-build.yml`](./.github/workflows/tauri-build.yml)):**
  - Triggered on pushes to `main` / `master`, `v*` version tags, or manual `workflow_dispatch`.
  - Runs a 3-target matrix on **Node.js `22` LTS** and **Rust `stable`**:
    - **Windows (`x64`)**: `.exe` / `.msi` installers
    - **macOS Intel (`x86_64-apple-darwin`)**: `.dmg` installer
    - **macOS Apple Silicon (`aarch64-apple-darwin`)**: `.dmg` installer
  - Generates cryptographically signed updater artifacts (`latest.json`) and publishes installers automatically to **[GitHub Releases](https://github.com/kamru1i/chuti-leave-tracker/releases)**.

---

## Author

**Kamrul Islam** — IT Officer, B&F Corporate  
- GitHub: [@kamru1i](https://github.com/kamru1i)
- Live App: [chuti-kamru1i.vercel.app](https://chuti-kamru1i.vercel.app)
- Desktop Releases: [github.com/kamru1i/chuti-leave-tracker/releases](https://github.com/kamru1i/chuti-leave-tracker/releases)
