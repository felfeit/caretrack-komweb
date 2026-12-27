## Project Configuration

- **Language**: JavaScript (JSDoc)
- **Package Manager**: npm
- **Add-ons**: tailwindcss, eslint, prettier

---

# AGENTS.md — AI Coding Agent Guidelines

This file defines the rules for AI coding agents working on the CARETRACK repository. Read this file and the relevant specifications in `documents/` before writing or editing code.

## 1. Source of Truth

- Read [`documents/trd/system.md`](documents/trd/system.md) first for stack, database schema, RLS policies, Storage, and Realtime rules.
- Read the matching PRD in `documents/prd/` and TRD in `documents/trd/` before implementing or modifying any feature.
- Never invent tables, columns, roles, or status values outside the specifications.

## 2. Architecture and Stack

- **Frontend & Server Layer:** SvelteKit (Form Actions, `+page.server.ts`, `+server.ts`).
- **Database, Auth, Storage, Realtime:** Supabase (`@supabase/ssr` for server-side session handling, `@supabase/supabase-js` for browser Realtime subscriptions).
- **Database tables:** `profiles` (`id`, `role`) and `laporan` (`id`, `judul`, `lokasi`, `status`, `photo_url`, `user_id`, `created_at`).
- **Allowed statuses:** `baru`, `diproses`, `selesai`.
- **Allowed roles:** `reporter`, `operator`.

## 3. Mandatory Coding Rules

### Do

- Validate all inputs on the server in SvelteKit Form Actions or API routes before writing to Supabase.
- Trim `judul` (1–120 chars) and `lokasi` (1–80 chars) before validation.
- Enforce authorization in PostgreSQL via Row Level Security (RLS), not only in UI conditionals.
- Validate uploaded photo MIME types (`image/jpeg`, `image/png`, `image/webp`) and max file size (`5 MB`) before uploading to Supabase Storage.
- Unsubscribe from Supabase Realtime channels inside Svelte component cleanup (`onDestroy` or `$effect` cleanup).
- Rely on Svelte template interpolation (`{value}`) to prevent XSS.

### Do Not

- Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code or `PUBLIC_*` environment variables.
- Never use `{@html ...}` with user-supplied data (`judul`, `lokasi`).
- Never bypass RLS for standard user requests.
- Never commit `.env` or secret keys to Git.

## 4. Verification Checklist

Before marking a task complete:

1. Run `npm run check` and confirm zero type or Svelte errors.
2. Run `npm run build` and confirm a clean production build.
3. Verify RLS policies for both `reporter` and `operator` roles.
