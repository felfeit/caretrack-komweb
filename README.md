# CARETRACK - Campus Facility Damage Reporting System

CARETRACK is a full-stack web application that lets campus users report damaged facilities with photo evidence and track repair progress (`open`, `in_progress`, `resolved`) in real time.

## Key Features

- **Public Landing Page (`/`):** Multi-band UPJ 60-30-10 landing page with an interactive Status Lifecycle Explorer and accessible **Guides & Resources** modals (Photo Evidence Guide, Status Lifecycle Rules, and Roles & Permissions).
- **Facility Damage Reporting (`/reports` & `/reports?new=1`):** Authenticated users submit reports via a centered modal (`title`, `location`, and optional `image/jpeg`, `image/png`, `image/webp` photo up to `5 MB`) stored in the `report-photos` bucket in Supabase Storage, with orphan-file rollback if database insertion fails. Unauthenticated visits to `/reports?new=1` redirect safely to `/auth/login?next=%2Freports%3Fnew%3D1`.
- **Live Status Tracking & KPI Metrics (`/reports`):** View independent KPI barcode summary cards (`Total Reports`, `Open`, `In Progress`, `Resolved`), search by title or location (`⌘K`), filter by status (`all`, `open`, `in_progress`, `resolved`), inspect photos in an accessible lightbox modal, and receive live `INSERT`, `UPDATE`, and `DELETE` updates on `public.reports` via Supabase Realtime.
- **Authentication & Role-Based Access (`/auth/login`, `/auth/register`, `POST /auth/logout`):** Campus Reporters (`reporter`) register, sign in, submit reports, and delete their own reports. Facility Operators (`operator`) advance repair status (`open` -> `in_progress` -> `resolved`) and moderate reports. Supabase Auth (`@supabase/ssr`), safe `?next=` redirects, and PostgreSQL Row Level Security (RLS) enforce all permissions.

## Tech Stack

- **Framework:** SvelteKit 3 (Svelte 5 runes, Vite 8, JavaScript with JSDoc)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Storage, Realtime)
- **Styling & Design System:** Tailwind CSS v4, UPJ 60-30-10 color tokens (`#0082C5`, `#008854`, `#EE3239`), `Geist` + `Work Sans` typography, and Heroicons v2 Solid
- **Deployment:** Vercel or Cloudflare Pages

## Quickstart

### 1. Prerequisites

- Node.js 24+
- A Supabase project (cloud or local via Supabase CLI)

### 2. Environment Setup

Copy `.env.example` to `.env` in the project root (never commit `.env` or secret keys to Git):

```env
PUBLIC_SUPABASE_URL=your_supabase_project_url
PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

### 3. Database Setup

Run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) in the Supabase SQL Editor to create `public.profiles`, `public.reports`, triggers, RLS policies, the `report-photos` Storage bucket, and the `supabase_realtime` publication.

### 4. Promote an Operator Account

All newly registered users receive the `reporter` role automatically through the `on_auth_user_created` database trigger. Promote a test account to `operator` in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'operator'
where email = 'operator@campus.edu';
```

### 5. Install and Run

```bash
npm install
npm run dev
```

### 6. Verify and Build

```bash
npm run lint
npm run check
node --test src/lib/validation/reports.test.js src/lib/validation/auth.test.js src/lib/validation/redirect.test.js src/lib/server/http.test.js src/lib/server/reports.test.js src/lib/realtime/reports.test.js
npm run build
```

## Deployment Notes (Vercel / Cloudflare Pages)

1. Connect the repository to Vercel or Cloudflare Pages.
2. Set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `PUBLIC_SUPABASE_ANON_KEY`; both are supported in `src/env.js`) in the platform environment variables. Never expose `SUPABASE_SERVICE_ROLE_KEY`.
3. Ensure `supabase/migrations/001_init.sql` has been applied to the target Supabase project and that the production URL is added to Supabase Auth Redirect URLs if email confirmation is enabled.

## Documentation

All product and technical specifications live in the `documents/` directory.

| Document                                                               | Purpose                                                                           |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`AGENTS.md`](AGENTS.md)                                               | Rules and guardrails for AI coding agents.                                        |
| [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) | Single source of truth for schema, constraints, RLS, Storage, and Realtime setup. |
| [`documents/trd/system.md`](documents/trd/system.md)                   | Shared SvelteKit + Supabase architecture, schema, API contract, and RLS rules.    |
| [`documents/prd/README.md`](documents/prd/README.md)                   | Index of Product Requirements Documents (PRDs).                                   |
| [`documents/trd/README.md`](documents/trd/README.md)                   | Index of Technical Requirements Documents (TRDs).                                 |
| [`documents/templates/README.md`](documents/templates/README.md)       | Authoring guide and templates for PRDs and TRDs.                                  |
