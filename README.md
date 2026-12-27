# CARETRACK — Campus Facility Damage Reporting System

CARETRACK is a full-stack web application that lets campus users report damaged facilities with photo evidence and track repair progress (`baru`, `diproses`, `selesai`) in real time.

## Key Features

- **Facility Damage Reporting:** Submit reports with validated title, location, and optional photo evidence stored in Supabase Storage.
- **Live Status Tracking:** Filter reports by status and receive real-time updates without reloading the page via Supabase Realtime.
- **Role-Based Access Control:** Campus Reporters submit and view reports; Facility Operators update repair status. Permissions are enforced with Supabase Auth and PostgreSQL Row Level Security (RLS).

## Tech Stack

- **Framework:** SvelteKit (Svelte 5, Vite, TypeScript / JavaScript ES6+)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Storage, Realtime)
- **Styling:** Tailwind CSS
- **Deployment:** Vercel or Cloudflare Pages

## Quickstart

### 1. Prerequisites

- Node.js 24+
- A Supabase project (cloud or local via Supabase CLI)

### 2. Environment Setup

Create a `.env` file in the project root (never commit `.env` to Git):

```env
PUBLIC_SUPABASE_URL=your_supabase_project_url
PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Install and Run

```bash
npm install
npm run dev
```

### 4. Build and Verify

```bash
npm run check
npm run build
```

## Documentation

All product and technical specifications live in the `documents/` directory.

| Document                                             | Purpose                                                                    |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| [`AGENTS.md`](AGENTS.md)                             | Rules and guardrails for AI coding agents.                                 |
| [`documents/README.md`](documents/README.md)         | Master index of all project documentation.                                 |
| [`documents/trd/system.md`](documents/trd/system.md) | Shared SvelteKit + Supabase architecture, schema, RLS, and security rules. |
| [`documents/prd/README.md`](documents/prd/README.md) | Index of Product Requirements Documents (PRDs).                            |
| [`documents/trd/README.md`](documents/trd/README.md) | Index of Technical Requirements Documents (TRDs).                          |
