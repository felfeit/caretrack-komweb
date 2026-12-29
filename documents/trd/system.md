# TRD-SYS: CARETRACK System Contract

Status: built on branch `development` · Last verified: 2026-12-29 (ran `npm run lint`, `npm run check`, `npm run build`, and `node --test`)
Code: `src/env.js`, `src/hooks.server.js`, `src/lib/`, `src/routes/`, `supabase/migrations/001_init.sql`
Source: CARETRACK Portfolio Specification

## 1. Purpose and scope

This document defines the shared technical contract for CARETRACK. The following feature TRDs inherit these rules:

- [`01-report-submission-and-photo-upload.md`](01-report-submission-and-photo-upload.md)
- [`02-realtime-report-tracking-and-status-update.md`](02-realtime-report-tracking-and-status-update.md)
- [`03-authentication-and-role-based-access.md`](03-authentication-and-role-based-access.md)

Out of scope: native mobile apps and email or SMS notification gateways.

## 2. Architecture and stack

| Layer                | Technology                             | Role                                                                                                        |
| -------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Full-stack Framework | SvelteKit (Svelte 5, Vite, JS + JSDoc) | Renders UI (`/`, `/reports`, `/auth/login`, `/auth/register`), runs SSR, Form Actions, and JSON API routes. |
| Design System        | Tailwind CSS v4 + Heroicons v2 Solid   | Applies UPJ 60-30-10 color tokens (`#0082C5`, `#008854`, `#EE3239`) with `Geist` + `Work Sans` typography.  |
| Database             | Supabase PostgreSQL                    | Stores `public.profiles` and `public.reports` with Row Level Security (RLS).                                |
| Authentication       | Supabase Auth + `@supabase/ssr`        | Manages email and password sessions through HTTP-only cookies.                                              |
| File Storage         | Supabase Storage                       | Stores photo evidence in the `report-photos` bucket (`{user_id}/{filename}`).                               |
| Realtime             | Supabase Realtime                      | Streams `INSERT`, `UPDATE`, and `DELETE` events from `public.reports`.                                      |
| Hosting              | Vercel / Cloudflare Pages              | Hosts the production SvelteKit build.                                                                       |

![CARETRACK System Architecture](../architecture/1-system-architecture.png)

### API endpoints and JSON contracts

| Endpoint            | Methods                  | Purpose                                                                  |
| ------------------- | ------------------------ | ------------------------------------------------------------------------ |
| `/api/reports`      | `GET`, `POST`            | List reports (optional `status` filter) and create a new `open` report.  |
| `/api/reports/[id]` | `GET`, `PATCH`, `DELETE` | Fetch a single report, update `status` (`operator`), or delete a report. |

All JSON API endpoints must follow these response contracts:

- Success: `{"data":...}`
- Error: `{"error":{"code":"...","message":"...","fields":[...]}}`

## 3. Shared data model

The canonical SQL definition lives in [`../../supabase/migrations/001_init.sql`](../../supabase/migrations/001_init.sql). All system identifiers must use English.

### Table: `public.profiles`

| Column       | Type                                | Constraint                                                                 |
| ------------ | ----------------------------------- | -------------------------------------------------------------------------- |
| `id`         | `uuid` (PK, FK -> `auth.users(id)`) | `ON DELETE CASCADE`.                                                       |
| `email`      | `text`                              | Nullable user email copied on signup.                                      |
| `role`       | `text`                              | `NOT NULL DEFAULT 'reporter'`, `CHECK (role IN ('reporter', 'operator'))`. |
| `created_at` | `timestamptz`                       | `NOT NULL DEFAULT now()`.                                                  |

Supporting database objects for `public.profiles`:

| Object                 | Type     | Behavior                                                                                                       |
| ---------------------- | -------- | -------------------------------------------------------------------------------------------------------------- |
| `handle_new_user()`    | Function | `SECURITY DEFINER` (`search_path = public`); inserts `(new.id, new.email, 'reporter')` on conflict do nothing. |
| `on_auth_user_created` | Trigger  | `AFTER INSERT ON auth.users`; calls `public.handle_new_user()`.                                                |
| `public.is_operator()` | Function | `STABLE SECURITY DEFINER` (`search_path = public`); checks `role = 'operator'` for `auth.uid()`.               |

### Table: `public.reports`

| Column       | Type                            | Constraint                                                                             |
| ------------ | ------------------------------- | -------------------------------------------------------------------------------------- |
| `id`         | `bigint` (PK)                   | `GENERATED ALWAYS AS IDENTITY`.                                                        |
| `user_id`    | `uuid` (FK -> `auth.users(id)`) | `NOT NULL`, `ON DELETE CASCADE`, owner of the report.                                  |
| `title`      | `text`                          | `NOT NULL`, `CHECK (char_length(btrim(title)) BETWEEN 1 AND 120)`.                     |
| `location`   | `text`                          | `NOT NULL`, `CHECK (char_length(btrim(location)) BETWEEN 1 AND 80)`.                   |
| `status`     | `text`                          | `NOT NULL DEFAULT 'open'`, `CHECK (status IN ('open', 'in_progress', 'resolved'))`.    |
| `photo_url`  | `text`                          | Nullable public URL for photo evidence.                                                |
| `photo_path` | `text`                          | Nullable Storage path (`{user_id}/{filename}`) used for cleanup on delete or rollback. |
| `created_at` | `timestamptz`                   | `NOT NULL DEFAULT now()`.                                                              |
| `updated_at` | `timestamptz`                   | `NOT NULL DEFAULT now()`, refreshed on every update.                                   |

Indexes, triggers, and Realtime for `public.reports`:

| Object                          | Type        | Detail                                                                |
| ------------------------------- | ----------- | --------------------------------------------------------------------- |
| `idx_reports_status_created_at` | Index       | `(status, created_at DESC)` on `public.reports`.                      |
| `idx_reports_created_at`        | Index       | `(created_at DESC)` on `public.reports`.                              |
| `set_updated_at()`              | Function    | Sets `new.updated_at = now()`.                                        |
| `trg_reports_updated_at`        | Trigger     | `BEFORE UPDATE ON public.reports`; calls `public.set_updated_at()`.   |
| `supabase_realtime`             | Publication | Includes `public.reports` for Realtime `postgres_changes` broadcasts. |

### Storage bucket: `report-photos`

| Setting             | Value                                   |
| ------------------- | --------------------------------------- |
| Bucket ID and name  | `report-photos`                         |
| Public access       | `true` (public read)                    |
| File size limit     | `5242880` bytes (5 MB)                  |
| Allowed MIME types  | `image/jpeg`, `image/png`, `image/webp` |
| Object path pattern | `{user_id}/{filename}` (UUID filename)  |

## 4. Shared security and RLS rules

Row Level Security (RLS) is enabled on `public.profiles` and `public.reports`. Storage policies restrict object writes in `report-photos`.

| Target            | Operation | Roles                 | Policy rule                                                                                                   |
| ----------------- | --------- | --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `public.profiles` | `SELECT`  | `authenticated`       | `auth.uid() = id` ("Users can view own profile"). No client `INSERT`, `UPDATE`, or `DELETE` policies.         |
| `public.reports`  | `SELECT`  | `anon, authenticated` | `true` ("Anyone can view reports").                                                                           |
| `public.reports`  | `INSERT`  | `authenticated`       | `auth.uid() = user_id AND status = 'open'` ("Authenticated users can create reports").                        |
| `public.reports`  | `UPDATE`  | `authenticated`       | `public.is_operator()` for `USING` and `WITH CHECK` ("Operators can update reports").                         |
| `public.reports`  | `DELETE`  | `authenticated`       | `public.is_operator() OR auth.uid() = user_id` ("Operators or owners can delete reports").                    |
| `storage.objects` | `SELECT`  | `public`              | `bucket_id = 'report-photos'` ("Public can view report photos").                                              |
| `storage.objects` | `INSERT`  | `authenticated`       | `bucket_id = 'report-photos' AND (storage.foldername(name))[1] = auth.uid()::text`.                           |
| `storage.objects` | `DELETE`  | `authenticated`       | `bucket_id = 'report-photos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_operator())`. |

Additional mandatory security controls:

- **Server-side validation:** Trim `title` (1-120 chars) and `location` (1-80 chars), check `status` values, and verify photo MIME type and size on the server before writing to Supabase.
- **Session validation:** Verify user sessions on the server with `supabase.auth.getUser()`.
- **XSS protection:** Render all user text with standard Svelte `{expression}` escaping. Never use `{@html ...}` for user input (`title`, `location`).
- **Secret hygiene:** Use only `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `PUBLIC_SUPABASE_ANON_KEY`) in client-accessible env vars. Never expose `SUPABASE_SERVICE_ROLE_KEY` or commit `.env` to Git.

## 5. System verification

- **Type and syntax check:** Run `npm run check` with zero errors.
- **Production build:** Run `npm run build` and verify a clean build output.
- **RLS verification:** Test `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `public.reports`, `public.profiles`, and `report-photos` using `anon`, `reporter`, and `operator` accounts.
