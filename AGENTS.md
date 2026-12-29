## Project Configuration

- **Language**: JavaScript (JSDoc)
- **Package Manager**: npm
- **Add-ons**: tailwindcss, eslint, prettier

---

# AGENTS.md - AI Coding Agent Guidelines

This file defines the rules for AI coding agents working on the CARETRACK repository. Read this file and the relevant specifications in `documents/` before you write or edit code.

## 1. Source of Truth

- Treat [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) as the single source of truth for database tables, columns, constraints, triggers, RLS policies, Storage rules, and Realtime publication.
- Read [`documents/trd/system.md`](documents/trd/system.md) first for stack, API contracts, schema summary, RLS policies, Storage, and Realtime rules.
- Read the matching PRD in [`documents/prd/README.md`](documents/prd/README.md) and TRD in [`documents/trd/README.md`](documents/trd/README.md) before you implement or modify any feature.
- Never invent tables, columns, roles, endpoints, or status values outside the specifications.

## 2. Architecture and Stack

- **Frontend & Server Layer:** SvelteKit (Form Actions, `+page.server.js`, `+server.js`).
- **Database, Auth, Storage, Realtime:** Supabase (`@supabase/ssr` for server-side session handling, `@supabase/supabase-js` for browser Realtime subscriptions).
- **Database tables:**
  - `public.profiles` (`id`, `email`, `role`, `created_at`)
  - `public.reports` (`id`, `user_id`, `title`, `location`, `status`, `photo_url`, `photo_path`, `created_at`, `updated_at`)
- **Allowed statuses:** `open`, `in_progress`, `resolved`.
- **Allowed roles:** `reporter`, `operator`.
- **API endpoints:** `/api/reports` and `/api/reports/[id]`.
- **API JSON contracts:**
  - Success response: `{"data":...}`
  - Error response: `{"error":{"code":"...","message":"...","fields":[...]}}`
- **Storage bucket:** `report-photos` (`{user_id}/{filename}`, max `5 MB`, allowed MIME types: `image/jpeg`, `image/png`, `image/webp`).
- **Realtime publication:** `public.reports` in `supabase_realtime`.

## 3. Mandatory Coding Rules

### Do

- Use strictly English system identifiers across code, SQL, APIs, and documentation.
- Validate all inputs on the server in SvelteKit Form Actions or API routes (`/api/reports`, `/api/reports/[id]`) before writing to Supabase.
- Trim `title` (1-120 chars) and `location` (1-80 chars) before validation.
- Return `{"data":...}` for successful JSON API responses and `{"error":{"code":"...","message":"...","fields":[...]}}` for JSON API errors.
- Validate user sessions on the server with `supabase.auth.getUser()`.
- Enforce authorization in PostgreSQL via Row Level Security (RLS), not only in UI conditionals.
- Validate uploaded photo MIME types (`image/jpeg`, `image/png`, `image/webp`) and max file size (`5 MB`) before uploading to the `report-photos` bucket under `{user_id}/{filename}`.
- Unsubscribe from Supabase Realtime channels inside Svelte component cleanup (`onDestroy` or `$effect` cleanup).
- Rely on Svelte template interpolation (`{value}`) to prevent XSS.

### Do Not

- Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code or `PUBLIC_*` environment variables.
- Never use `{@html ...}` with user-supplied data (`title`, `location`).
- Never bypass RLS for standard user requests.
- Never commit `.env` or secret keys to Git.

## 4. Verification Checklist

Before marking a task complete:

1. Run `npm run check` and confirm zero type or Svelte errors.
2. Run `npm run build` and confirm a clean production build.
3. Verify RLS policies for both `reporter` and `operator` roles.
