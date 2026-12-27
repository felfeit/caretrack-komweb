# TRD-SYS: CARETRACK System Contract

Status: proposed · Last verified: 2026-12-27 (verified against SvelteKit + Supabase portfolio architecture) Code: `src/` (planned), `supabase/migrations/` (planned) Source: CARETRACK Portfolio Specification

## 1. Purpose and scope

This document defines the shared technical contract for the CARETRACK web application. Feature TRDs (`01-report-submission.md`, `02-report-tracking-status.md`, and `03-auth-and-roles.md`) inherit these stack rules, database schemas, RLS policies, storage rules, and security controls. Out of scope: native mobile apps and email/SMS notification gateways.

## 2. Architecture and stack

| Layer                | Technology                      | Role                                                                       |
| -------------------- | ------------------------------- | -------------------------------------------------------------------------- |
| Full-stack Framework | SvelteKit (Svelte 5, Vite)      | Renders UI, handles SSR, and runs server-side validation via Form Actions. |
| Database             | Supabase PostgreSQL             | Stores user profiles and facility damage reports with RLS.                 |
| Authentication       | Supabase Auth + `@supabase/ssr` | Manages email/password sessions via HTTP-only cookies.                     |
| File Storage         | Supabase Storage                | Stores damage photo evidence in the `report-photos` bucket.                |
| Realtime             | Supabase Realtime               | Broadcasts `INSERT`, `UPDATE`, and `DELETE` events on `laporan`.           |
| Hosting              | Vercel / Cloudflare Pages       | Hosts the production SvelteKit build.                                      |

![CARETRACK System Architecture](./assets/system-architecture.png)

## 3. Shared data model

### Table: `profiles`

| Column       | Type                               | Constraint                                                                 |
| ------------ | ---------------------------------- | -------------------------------------------------------------------------- |
| `id`         | `uuid` (PK, FK -> `auth.users.id`) | `ON DELETE CASCADE`.                                                       |
| `role`       | `text`                             | `NOT NULL DEFAULT 'reporter'`, `CHECK (role IN ('reporter', 'operator'))`. |
| `created_at` | `timestamptz`                      | `DEFAULT now()`.                                                           |

### Table: `laporan`

| Column       | Type                           | Constraint                                                                      |
| ------------ | ------------------------------ | ------------------------------------------------------------------------------- |
| `id`         | `bigint` (PK)                  | `GENERATED ALWAYS AS IDENTITY`.                                                 |
| `title`      | `text`                         | `NOT NULL`, `CHECK (char_length(trim(title)) BETWEEN 1 AND 120)`.               |
| `location`   | `text`                         | `NOT NULL`, `CHECK (char_length(trim(location)) BETWEEN 1 AND 80)`.             |
| `status`     | `text`                         | `NOT NULL DEFAULT 'baru'`, `CHECK (status IN ('baru', 'diproses', 'selesai'))`. |
| `photo_url`  | `text`                         | Nullable public URL or storage path for photo evidence.                         |
| `user_id`    | `uuid` (FK -> `auth.users.id`) | `NOT NULL`, owner of the report.                                                |
| `created_at` | `timestamptz`                  | `DEFAULT now()`.                                                                |

## 4. Shared security and RLS rules

- **Row Level Security (RLS):** Enabled on both `profiles` and `laporan`.
  - `SELECT` on `laporan`: Allowed for all authenticated users (or public read if portfolio demo mode is enabled).
  - `INSERT` on `laporan`: Allowed for authenticated users where `auth.uid() = user_id`.
  - `UPDATE` on `laporan`: Allowed only for users whose `profiles.role = 'operator'`.
- **XSS protection:** Render all user text with standard Svelte `{expression}` escaping. Never use `{@html ...}` for user input.
- **Secret hygiene:** Use only `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` in the app. Keep `.env` out of Git.

## 5. System verification

- **Type & syntax check:** Run `npm run check` with zero errors.
- **Production build:** Run `npm run build` and verify deployment preview.
- **RLS verification:** Test `INSERT` and `UPDATE` using both a `reporter` account and an `operator` account to confirm unauthorized updates are rejected by PostgreSQL.
