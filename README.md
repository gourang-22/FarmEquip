# FarmEquip

[![Launch Live Demo](https://img.shields.io/badge/Launch_Live_Demo-Vercel-2F5233?style=for-the-badge&logo=vercel&logoColor=white)](https://farm-equip-478z.vercel.app/login)
[![Live Website](https://img.shields.io/badge/Live_Website-farm--equip--478z.vercel.app-1E3A2F?style=for-the-badge)](https://farm-equip-478z.vercel.app)
[![Hackathon](https://img.shields.io/badge/PromptWars_%C3%97_7Blocks-Hackathon_Submission-B85D19?style=for-the-badge)](#acknowledgments)
[![Languages](https://img.shields.io/badge/Languages-EN_%7C_HI_%7C_MR-4B694D?style=for-the-badge)](#multilingual--voice-search-capabilities)

**Share Equipment. Empower Farmers.**

> **Live Deployment:** **[https://farm-equip-478z.vercel.app](https://farm-equip-478z.vercel.app)**  
> **For Hackathon Judges — No Account Required:** Explore both the **Farmer Portal** and **Equipment Owner Portal** immediately with pre-populated listings, bookings, notifications, and analytics directly from **[https://farm-equip-478z.vercel.app/login](https://farm-equip-478z.vercel.app/login)** (no sign-up or email verification needed).

FarmEquip is a community agricultural equipment rental marketplace that connects smallholder farmers needing seasonal machinery with local equipment owners looking to share idle assets, manage bookings transparently, and earn reliable rental income.

Built for the **PromptWars × 7Blocks** hackathon.

![FarmEquip Landing Page Hero](docs/screenshots/01-landing-page-hero.png)

---

## Visual Showcase & Product Demo

> **Demo Video:** [Watch the Full FarmEquip Demonstration Video on Google Drive](https://drive.google.com/file/d/1kkSfCjetlEMTkGT65r7YhCf8YI4aflx2/view?usp=drive_link)

### Core Platform Screenshots

| Onboarding & Demo Access | Farmer Dashboard |
| :---: | :---: |
| ![Authentication & Demo Access](docs/screenshots/03-authentication-and-demo-access.png) | ![Farmer Dashboard](docs/screenshots/04-farmer-dashboard.png) |
| **Prominent above-the-fold Farmer & Owner demo banner** | **Farmer Dashboard with nearby equipment & spend overview** |

| Equipment Discovery & Filters | Equipment Details & Cost Calculator |
| :---: | :---: |
| ![Equipment Discovery & Filters](docs/screenshots/05-equipment-discovery-and-filters.png) | ![Rental Cost Calculator](docs/screenshots/09-rental-cost-calculator.png) |
| **Category, locality, budget & availability filters** | **Transparent INR quote breakdown (rate, delivery, operator, deposit)** |

| Gemini AI Natural-Language Search (Hindi) | Suitability Assistant & Smart Alternatives |
| :---: | :---: |
| ![Natural-Language Search](docs/screenshots/11-natural-language-search.png) | ![Smart Equipment Recommendations](docs/screenshots/13-smart-equipment-recommendations.png) |
| **Hindi query interpreted into editable marketplace filter chips** | **Grounded recommendations with missing-detail notes & alternatives** |

| Equipment Owner Dashboard | Earnings & Utilization Analytics |
| :---: | :---: |
| ![Owner Dashboard](docs/screenshots/14-owner-dashboard.png) | ![Earnings Analytics](docs/screenshots/17-earnings-analytics.png) |
| **Shared Baramati owner business workspace** | **Completed rental revenue & 30-day fleet utilization metrics** |

| हिन्दी (Hindi) Interface | मराठी (Marathi) Interface |
| :---: | :---: |
| ![Hindi Interface](docs/screenshots/20-hindi-interface.png) | ![Marathi Interface](docs/screenshots/21-marathi-interface.png) |
| **Natural agricultural Hindi with preserved listing titles** | **Natural agricultural Marathi with Devanagari typography rules** |

<details>
<summary><strong>View all 22 presentation screenshots &amp; 8-chapter video timeline</strong></summary>

#### Additional Screens (`docs/screenshots/`)

| Screen | Preview | Screen | Preview |
| :--- | :---: | :--- | :---: |
| `02` Equipment Categories | ![Categories](docs/screenshots/02-equipment-categories.png) | `06` Equipment Details | ![Details](docs/screenshots/06-equipment-details.png) |
| `07` Side-by-Side Comparison | ![Comparison](docs/screenshots/07-equipment-comparison.png) | `08` Availability Calendar | ![Calendar](docs/screenshots/08-availability-calendar.png) |
| `10` Booking Confirmation | ![Booking](docs/screenshots/10-booking-workflow.png) | `12` Regional Voice Controls | ![Voice](docs/screenshots/12-regional-language-voice-search.png) |
| `15` Fleet Listing Management | ![Fleet](docs/screenshots/15-equipment-listing-management.png) | `16` Rental Request Queue | ![Requests](docs/screenshots/16-rental-request-management.png) |
| `18` Machine Utilization | ![Utilization](docs/screenshots/18-equipment-utilization-analytics.png) | `19` Community Impact Preview | ![Impact](docs/screenshots/19-community-impact-dashboard.png) |

| `22` Mobile Responsive Interface (`390 × 844`) |
| :---: |
| <img src="docs/screenshots/22-mobile-responsive-interface.png" alt="Mobile Responsive Interface" width="320" /> |

#### 8-Chapter Video Walkthrough (`05:03`, 1920×1080 @ 30 FPS)

| Chapter | Timestamps | Highlights |
| :--- | :---: | :--- |
| **1. Introduction** | `00:00 – 00:55` | Hero landing, 6 categories, interactive Farmer/Owner walkthrough, demo entry cards |
| **2. Authentication** | `00:55 – 01:10` | Role selection & prominent `"Experience FarmEquip — No account required"` banner |
| **3. Farmer Experience** | `01:10 – 02:20` | Dashboard, filters, details, calendar, calculator, booking, comparison, notifications, reviews, profile |
| **4. Smart Innovation** | `02:20 – 02:55` | Live Hindi Gemini search, EN/HI/MR voice controls, Suitability Assistant & Smart Alternatives |
| **5. Owner Experience** | `02:55 – 03:55` | Dashboard, fleet inventory, wizard + WebP upload, calendar, requests, history, analytics, reviews |
| **6. End-to-End Booking & Trust** | `03:55 – 04:24` | Owner acceptance → Farmer `Accepted` status + post-acceptance contact reveal + slot locking |
| **7. Accessibility & Impact** | `04:24 – 04:48` | Hindi & Marathi UI switching, Community Impact Preview, mobile responsive showcase |
| **8. Closing** | `04:48 – 05:03` | Return to hero + *"FarmEquip — Making essential farming equipment accessible, affordable and community-driven."* |

</details>

---

## Problem Statement

Agricultural mechanization remains financially out of reach for many small and marginal farmers due to high capital purchase costs, fragmented local availability, opaque daily pricing, and language barriers when searching digital marketplaces. Meanwhile, tractors, harvesters, rotavators, sprayers, seed drills, and water pumps often sit idle between seasonal operations on neighbouring farms.

## Proposed Solution

FarmEquip provides a unified bilingual/trilingual web platform where:
- **Farmers** discover nearby equipment in **English, हिन्दी (Hindi), or मराठी (Marathi)** via standard filters, **natural-language AI search**, **suitability matching**, or **voice input**, compare up to three machines side-by-side, inspect date-level availability calendars, receive upfront itemized quotes in INR, and send booking requests.
- **Equipment Owners** list machinery through a multi-step wizard with WebP photo optimization, manage date availability and maintenance blocks, accept or decline incoming requests, coordinate pickup or delivery after acceptance, track handover/return lifecycles, and monitor actual earnings and 30-day utilization.
- **Zero-signup Demo Workspaces** let judges and visitors explore a realistic, session-isolated Baramati/Maharashtra community marketplace as either role without creating an account.

---

## Target Users

| Role | Primary Goals on FarmEquip |
| :--- | :--- |
| **Farmers** | Find available machinery near their village/taluka/district within budget, compare specifications and total rental costs upfront, request specific dates, and review completed rentals. |
| **Equipment Owners** | Monetize idle farm machinery, upload machine photos and specs, block maintenance/personal dates, approve non-overlapping bookings, coordinate pickup/delivery, and track revenue & fleet utilization. |

---

## Key Features

### Public Website & Onboarding
- Editorial landing page with category directory across **6 machinery categories**: *Tractors, Harvesters, Rotavators, Sprayers, Seed Drills, and Water Pumps*.
- Interactive, keyboard-accessible **Farmer & Owner walkthrough** (`5` steps per journey), FAQ accordion, and privacy/terms pages.
- **Top-of-page Demo Banner** directly above both `/login` and `/register` (`"Experience FarmEquip — No account required"`) for one-click exploration as a Farmer or Equipment Owner.
- Full Supabase email/password authentication with email verification, password reset (`/forgot`, `/reset`), persistent SSR sessions, and strict role-based portal routing (`/account`, `/farmer/*`, `/owner/*`).

### Farmer Portal (`/farmer/*`)
- **Dashboard (`/farmer/dashboard`)**: Nearby machinery overview (within 50 km straight-line distance when coordinates are set, or matching locality), spending totals, pending/accepted/active counts, shortlisted machines, and recent activity.
- **Marketplace (`/farmer/equipment`)**: Full-text search, category filters, locality & radius distance filtering, daily price range, condition & minimum rating filters, date availability filtering, delivery/operator toggles, verified-owner filter, grid/list view, and sorting.
- **Equipment Detail & Quote Calculator (`/farmer/equipment/[id]`)**: Multi-photo gallery, specifications, supported tasks/crops/accessories, live calendar showing reserved/blocked days, delivery vs. pickup toggle, optional operator toggle, and immutable total estimate (including refundable deposit, delivery, and operator breakdown).
- **Side-by-Side Compare (`/farmer/compare`) & Saved (`/farmer/saved`)**: Persistent shortlist and up to 3-listing comparison with shared calendar visibility.
- **Bookings & Reviews (`/farmer/bookings`, `/farmer/reviews`)**: Status tracking (`Pending`, `Accepted`, `Active`, `Cancelled`, `Declined`, `Completed`), pending cancellation, post-acceptance owner contact reveal, and verified reviews restricted strictly to completed rentals.
- **Profile & Notifications (`/farmer/profile`, `/farmer/notifications`)**: Locality, optional coordinates, farm size/crops, preferred UI language, and in-app read/unread tracking.

### Equipment Owner Portal (`/owner/*`)
- **Overview (`/owner/dashboard`)**: Fleet metrics, live field status, 30-day utilization summary, pending requests, upcoming handovers, active rentals, maintenance attention items, feedback, and notifications.
- **Multi-Step Listing Wizard (`/owner/add`)**: Draft persistence, category/brand/model/condition/year, category-specific technical specs, supported tasks/crops/accessories, daily rate/deposit/minimum days, pickup & delivery radius pricing, availability rules, and photo upload.
- **Equipment Fleet (`/owner/equipment`, `/owner/equipment/[id]`)**: Filterable fleet inventory, edit listings, toggle status (`Published`, `Paused`, `Maintenance`, `Archived`), and **"Preview as farmer"** view.
- **Availability Calendar (`/owner/calendar`)**: Interactive day-level calendar to add/remove maintenance blocks and distinguish owner blocks from active/accepted bookings.
- **Rental Lifecycle & History (`/owner/requests`, `/owner/active`, `/owner/history`)**: Accept or decline requests with optional reason, record handover (`Active`) and return (`Completed`), view CSV-exportable booking records, and inspect immutable booking totals.
- **Analytics & Reviews (`/owner/analytics`, `/owner/reviews`)**: Real database calculations of completed rental earnings (excluding refundable deposits) and 30-day rentable equipment-day utilization, plus filterable farmer ratings.

---

## Workflows

### Farmer Rental Workflow
1. Search via filters, natural-language AI, or voice search → open listing detail.
2. Select available future dates (`1–366` days, respecting listing minimum days) and delivery/operator options.
3. Submit rental request (`Pending`) with server-verified quote snapshot.
4. Once Owner accepts (`Accepted`), owner phone/email/delivery coordinates become visible to coordinate handover.
5. After rental return (`Completed`), submit/edit/delete a rating & review.

### Owner Management Workflow
1. Save business profile & public service area → publish a listing via the wizard (`supabase/storage` `equipment-images` bucket in production; session-scoped PGlite assets in demo).
2. Receive notification for incoming `Pending` request → **Accept** (reserves exclusive calendar days and exposes contact info to the farmer) or **Decline**.
3. Record **Handover** (`Active`) and **Return** (`Completed`) → analytics earnings & utilization update immediately from database records.

---

## Smart Discovery & Recommendation Features

Implemented server-side in [`src/lib/ai/discovery.ts`](src/lib/ai/discovery.ts), [`src/lib/ai/gemini.ts`](src/lib/ai/gemini.ts), and [`src/app/api/farmer/ai/route.ts`](src/app/api/farmer/ai/route.ts):

- **Natural-Language Search**: Understands English, Hindi, Marathi, and transliterated regional queries; extracts structured search parameters (category, task, acreage, locality, min/max INR budget, dates, duration, delivery/operator requirements) via Gemini structured JSON output + Zod validation, then queries PostgreSQL through existing validated filters—**never** raw model-generated SQL.
- **Editable Filter Chips**: Shows interpreted criteria transparently so farmers can inspect or clear individual filters.
- **Suitability Assistant**: Matches farmer task, acreage, budget, and schedule against real authorized marketplace listings, citing verified listing attributes, deterministic INR quote estimates, and explicit missing-information prompts without fabricating specifications.
- **Smart Alternatives**: When exact matches are unavailable, surfaces grounded alternatives from real inventory while explicitly labelling relaxed criteria (nearby locality, different date window, alternate category, or comparable pricing) without silently exceeding budget.
- **Graceful Fallback & Guardrails**: Per-actor rate limiting (`15 req / 60s`), `4 KB` input cap, `9s` API timeout, strict listing-ID verification against authorized marketplace results (rejecting hallucinated IDs), PII exclusion from prompts, and automatic fallback notice allowing standard search to continue seamlessly if Gemini is unavailable.

---

## Multilingual & Voice Search Capabilities

- **Full Local UI Dictionaries** (`src/i18n/en.ts`, `src/i18n/hi.ts`, `src/i18n/mr.ts`): Complete agricultural terminology across **English (`en`)**, **हिन्दी (`hi`)**, and **मराठी (`mr`)** with zero runtime Gemini calls for static interface translation.
- **Persistent Language Switcher**: Accessible from the public header/footer, login/register pages, farmer topbar/mobile menu, and owner topbar/mobile menu; persists via the `fe_lang` HTTP-only cookie and synchronizes to `public.profiles.preferred_language` (and demo session profiles).
- **Devanagari Typography Rules**: Explicit `globals.css` line-height, letter-spacing, and text-wrapping adjustments prevent matra/conjunct clipping across buttons, hero headlines, and sidebars.
- **User Content Preservation**: Equipment titles, descriptions, village names, and review text remain untouched in their stored language.
- **Voice Search (`Web Speech API`)**: Synchronizes default speech recognition locale (`en-IN`, `hi-IN`, `mr-IN`) with the active UI language, supports live transcript editing before submission, microphone permission/error states, and unsupported-browser fallback.

---

## Booking, Privacy & Trust Mechanisms

- **Row-Level Security & RPC Gateway**: Private `farm.*` tables have zero direct client grants; all reads and writes pass through authenticated PostgreSQL `security definer` functions (`farmer_workspace`, `farmer_change`, `owner_workspace`, `owner_change`) locked to `auth.uid()` and `public.profiles.role`.
- **Conflict-Free Calendar Reservations**: `farm.calendar` enforces a unique `(item, day)` key with row-level locking (`FOR UPDATE` / `FOR SHARE`) so overlapping accepted/active bookings or maintenance blocks are rejected atomically even under concurrent requests.
- **Immutable Quotes in Integer Paise**: `farm.quote` computes daily rate, subtotal, delivery, operator, and deposit in integer paise server-side and rejects stale client estimates (`Pricing changed`).
- **Post-Acceptance Contact Privacy**: Farmer and Owner contact fields (`phone`, `email`, locality/delivery address) are withheld until a booking reaches `Accepted` / `Active` / `Completed`, and only exposed to that specific booking's two participants.
- **Validated Media Handling**: Production uploads decode and re-encode JPEG/PNG/WebP uploads (`≤ 4 MB`) to `1400 px` WebP via `sharp` into per-owner folders in the `equipment-images` Supabase Storage bucket with RLS owner policies.

---

## Community Impact

FarmEquip pairs illustrative preview metrics on the public landing page (*"Illustrative demo data"* badge) with real per-account operational tracking inside the Owner portal:
- **Farmers**: Reduces upfront barrier to mechanization by enabling day-based seasonal equipment access with transparent cost comparisons.
- **Equipment Owners**: Tracks real **completed rental earnings** (excluding refundable deposits) and **30-day fleet utilization** across rentable equipment-days, encouraging higher machinery sharing efficiency across local talukas and districts.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Full-Stack Framework** | **Next.js 16** (`App Router` frontend & backend: SSR, Server Actions, Route Handlers), React 19, TypeScript 5.9, Tailwind CSS v4, Motion (`motion/react`), Lucide React, Fontsource (`DM Sans`, `Instrument Serif`) |
| **Production Hosting** | **Vercel** (serverless Next.js runtime & CDN hosting at [farm-equip-478z.vercel.app](https://farm-equip-478z.vercel.app)) |
| **Authentication & Production DB** | **Supabase** (`@supabase/ssr`, `@supabase/supabase-js`) — Auth, PostgreSQL database with versioned SQL migrations, RLS, `security definer` RPCs, and `equipment-images` Storage bucket |
| **Isolated Demo Database** | **Neon PostgreSQL** (`FARMEQUIP_DEMO_DATABASE_URL` in production for isolated signed-cookie demo workspaces) + embedded `@electric-sql/pglite` (`demo/*.sql`) for zero-config local development |
| **AI Discovery & Voice** | **Google Gemini** (`GEMINI_MODEL=gemini-3.5-flash-lite`, structured JSON outputs with Zod 4 validation) + browser `SpeechRecognition` (`en-IN`, `hi-IN`, `mr-IN`) |
| **Validation & Image Processing** | Zod 4, Sharp (`1400 px` WebP re-encoding & metadata stripping) |
| **Automated Testing** | **Playwright** (`@playwright/test` + Chrome E2E suite) & Node `tsx --test` SQL/unit suite |

---

## System Architecture

```mermaid
flowchart LR
  User["Farmer / Owner Browser"] -->|"HTTPS / SSR & Server Actions"| Vercel["Vercel Hosting (Next.js 16 Frontend & Backend)"]
  User -->|"Web Speech Voice Transcript"| Vercel
  Vercel -->|"Cookie & Role Guard"| AuthCheck{"Session Mode"}

  AuthCheck -->|"Authenticated User"| Supabase["Supabase (Auth, PostgreSQL RLS/RPCs & Storage)"]
  AuthCheck -->|"Signed fe_demo Cookie"| Neon["Neon PostgreSQL (Isolated Demo Workspaces)"]

  Vercel -->|"POST /api/farmer/ai (Zod Validated)"| Gemini["Google Gemini (Search & Suitability AI)"]
  Gemini -->|"Structured Filters & Match IDs"| Vercel
  Vercel -->|"Verified Catalog Query"| Supabase
  Vercel -->|"Verified Demo Catalog Query"| Neon

  Vercel -->|"POST /api/owner-images (Sharp WebP)"| Supabase
  Vercel -->|"POST /api/demo-images (Sharp WebP)"| Neon
```

---

## Local Installation & Setup

### Prerequisites
- **Node.js 24 LTS** (or Node 20+) and `npm`
- A **Supabase** project (free tier works) for real user accounts & production Storage
- A **Google Gemini API key** for AI equipment discovery (optional; marketplace search still works without it)

### 1. Clone and Install Dependencies
```sh
git clone https://github.com/gourang-22/FarmEquip.git
cd FarmEquip
npm ci
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
```sh
cp .env.example .env.local
```

Required variables in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Your Supabase publishable (`sb_publishable_...`) key
- `SITE_URL`: `http://localhost:3000` for local development (or your deployed origin)
- `DEMO_SESSION_SECRET`: Generate a 64-char hex secret via:
  ```sh
  node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
  ```
- `GEMINI_API_KEY`: Your server-only Google AI Studio / Gemini API key
- `GEMINI_MODEL`: `gemini-3.5-flash-lite` (default)

### 3. Apply Supabase Database Migrations (Production Accounts & Storage)
Run the 7 migrations in [`supabase/migrations/`](supabase/migrations/) **in filename order** via the Supabase SQL Editor (or `supabase db push` with the Supabase CLI):
1. `202612070001_profiles.sql` — User profiles, roles (`farmer`, `owner`), `preferred_language`
2. `202612070002_farmer_market.sql` — Core `farm` schema, equipment, bookings, calendar, reviews, marketplace views
3. `202612070003_farmer_api.sql` — Initial farmer workspace/mutation RPCs
4. `202612090001_owner_portal.sql` — Owner business profiles, drafts, owner notifications, workflow extensions
5. `202612090002_owner_api.sql` — `owner_workspace` / `owner_change` RPCs and updated farmer queries
6. `202612090003_equipment_storage.sql` — `equipment-images` bucket & owner/published Storage RLS policies
7. `202612090004_booking_contact_sharing.sql` — Post-acceptance contact-sharing rules across portals

In **Supabase Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/confirm**` to **Redirect URLs**.

### 4. Start the Application
```sh
npm run dev
```
Open http://localhost:3000 (landing page) or http://localhost:3000/login.
*(Note: On Windows, `package.json` configures both `dev` and `build` with `--webpack` for clean compatibility with `@electric-sql/pglite` and `postgres`.)*

For hosted/serverless deployments (such as Vercel), set `FARMEQUIP_DEMO_DATABASE_URL` to a separate PostgreSQL database provisioned with [`demo/bootstrap.sql`](demo/bootstrap.sql), `202612070001`–`202612070003`, [`demo/fixtures.sql`](demo/fixtures.sql), and [`demo/owner.sql`](demo/owner.sql) in order (otherwise embedded PGlite is disabled on serverless instances).

---

## Demo Account Access

Judges and visitors can explore the full live application at **[https://farm-equip-478z.vercel.app](https://farm-equip-478z.vercel.app)** (or locally at `http://localhost:3000`) **without creating an account or verifying an email**:

1. Open **[https://farm-equip-478z.vercel.app/login](https://farm-equip-478z.vercel.app/login)** or **[https://farm-equip-478z.vercel.app/register](https://farm-equip-478z.vercel.app/register)**.
2. At the top of the page under **"Experience FarmEquip — No account required"**, select one of the two instant workspaces:
   - **Explore as Farmer** — launches a session-isolated demo workspace pre-populated with **36 equipment listings** across six Maharashtra communities, active bookings, saved items, comparison tools, notifications, and Gemini AI search & suitability recommendations.
   - **Explore as Equipment Owner** — launches the **Nira Farm Services (Baramati)** owner workspace with fleet management, the 7-step listing wizard (including WebP photo upload), availability calendar, incoming rental requests, date-simulated handover/return controls, and completed-booking earnings & utilization analytics.
3. Click **Switch to owner demo** or **Switch to farmer demo** in the sidebar to test real-time cross-portal workflows (Farmer requests equipment → Owner accepts → Farmer sees `Accepted` status & owner contact details → Owner starts & completes rental → Farmer submits review) inside the same isolated Neon demo session. Signing out and starting a new demo creates an independent workspace.

---

## Testing & Deployment Status

**Deployment Status:** Live on Vercel ([https://farm-equip-478z.vercel.app](https://farm-equip-478z.vercel.app)) with **zero known critical deployment blockers** (Latest verified code commit: `611ba19`).

| Verification Suite | Scope / Command | Verified Result |
| :--- | :--- | :--- |
| Type checking | `npm run typecheck` | **Passed** (`0` TypeScript errors) |
| Linting | `npm run lint` | **Passed** (`0` ESLint errors) |
| Unit & SQL tests | `npm test` (`tsx --test tests/*.test.ts`) | **19 / 19 passed** (validation, HMAC demo cookies, `profiles` RLS, farmer & owner PGlite workflows, owner/storage SQL policies, AI validation/fallbacks/isolation, `en`/`hi`/`mr` parity & persistence) |
| Production build | `npm run build` | **Passed** (`next build --webpack`) |
| Local E2E tests | `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` | **18 / 18 passed** (`41.6s` — landing, walkthrough, accessibility, phone/tablet/desktop responsiveness, demo access, farmer & owner booking lifecycle, HI/MR/EN reload persistence) |
| Live functionality audit | Headless Chrome end-to-end audit on `https://farm-equip-478z.vercel.app` | **11 / 11 passed** (`0` console errors, `0` React page errors, `0` HTTP `>= 400` responses across public pages, marketplace search/compare, Gemini NL search & suitability assistant, WebP demo upload, full booking lifecycle, HI/MR/EN switch, and mobile overflow) |
| Live E2E suite | `PLAYWRIGHT_BASE_URL=https://farm-equip-478z.vercel.app npm run test:e2e` | **16 / 18 passed** — the 2 failures (`i18n.spec.ts:102` and `owner.spec.ts:34`) were `5000ms` Playwright assertion timeouts under remote Vercel-to-Neon WAN latency; both exact flows passed in the separate 11/11 live audit |

### Remaining Verification Limitations
- **Real Supabase Email Auth on Vercel URL**: Real user signup confirmation and password-reset email links require manual inbox interaction and configuring `https://farm-equip-478z.vercel.app` + `https://farm-equip-478z.vercel.app/auth/confirm` in Supabase Auth URL Configuration.
- **Browser Microphone Voice Input**: Interactive microphone capture via the Web Speech API requires manual user permission in a live browser; headless tests verify the control state and text-search fallback.

---

## Future Scope

- Integrated payment & escrow settlement (UPI / split deposit release)
- Automated background cleanup of unattached/orphaned `equipment-images` drafts
- Distributed rate limiting (Redis / KV store) for horizontal multi-instance AI scaling
- Localized Supabase Auth confirmation & recovery email templates in Hindi and Marathi

---

## Acknowledgments

Built by **FarmEquip** for the **PromptWars × 7Blocks** Hackathon.
