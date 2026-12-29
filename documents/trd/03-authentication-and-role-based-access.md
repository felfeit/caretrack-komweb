# TRD-03: Authentication and Role-Based Access

Status: built on branch `development` · Last verified: 2026-12-29 (ran unit tests, `npm run lint`, `npm run check`, and `npm run build`)
Code: `src/env.js`, `src/hooks.server.js`, `src/lib/validation/{auth,redirect}.js`, `src/routes/+layout.{server.js,js,svelte}`, `src/routes/auth/{login,register,logout}/`, `src/lib/components/Sidebar.svelte`, `supabase/migrations/001_init.sql`
Source: PRD [`../prd/03-authentication-and-role-based-access.md`](../prd/03-authentication-and-role-based-access.md)

## 1. Purpose and scope

This document defines the technical design for Supabase Auth session management in SvelteKit and PostgreSQL RLS role enforcement. It covers PRD-03 requirements FR-1 through FR-3 and NFR-1.

Out of scope: report submission (`TRD-01`) and Realtime tracking (`TRD-02`).

## 2. How it works today

Implemented across `src/hooks.server.js`, `src/routes/+layout.{server.js,js,svelte}`, `/auth/login`, `/auth/register`, `POST /auth/logout`, `src/lib/validation/{auth,redirect}.js`, and `Sidebar.svelte`, backed by `public.profiles` and PostgreSQL RLS policies.

## 3. Requirements

| ID  | Requirement                                                                                                                                               | PRD         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| F1  | Configure `createServerClient` from `@supabase/ssr` inside `src/hooks.server.js` and expose `safeGetSession()` on `event.locals`.                         | FR-1, NFR-1 |
| F2  | Implement `/auth/login`, `/auth/register`, and `POST /auth/logout` with `sanitizeNextPath()` `?next=` redirect defaulting to `/reports`.                  | FR-1        |
| F3  | Maintain PostgreSQL trigger `on_auth_user_created` calling `public.handle_new_user()` to insert `(new.id, new.email, 'reporter')` into `public.profiles`. | FR-2        |
| F4  | Enforce RLS policies on `public.reports` using `public.is_operator()` for `UPDATE` and `public.is_operator() OR auth.uid() = user_id` for `DELETE`.       | FR-3        |

## 4. Design

![Authentication and Role-Based Access Architecture](../architecture/4-authentication-and-role-based-access.png)

Key decisions:

- **Validate sessions with `auth.getUser()` instead of `getSession()`.** On the server, `getSession()` reads the cookie without verifying it against Supabase Auth. Calling `getUser()` guarantees the JWT is valid and not spoofed.
- **Database trigger and `SECURITY DEFINER` helper.** `public.handle_new_user()` populates `public.profiles` on signup so users cannot self-assign `role = 'operator'`. `public.is_operator()` checks operator role without RLS recursion.

## 5. Interfaces

| Item                                       | Detail                                                                                                                                                                 |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks.server.js`                      | Attaches `event.locals.supabase` and `event.locals.safeGetSession()`.                                                                                                  |
| `src/routes/auth/login/+page.server.js`    | Signs in with email/password and redirects (`303`) to `sanitizeNextPath(next, '/reports')`.                                                                            |
| `src/routes/auth/register/+page.server.js` | Registers new `reporter` accounts (ignoring any client role) and redirects (`303`) to `sanitizeNextPath(next, '/reports')` when a session is issued.                   |
| `src/routes/auth/logout/+server.js`        | Handles `POST` only, calls `supabase.auth.signOut()`, and redirects (`303`) to `/`.                                                                                    |
| `public.profiles`                          | Columns: `id` (`uuid`), `email` (`text`), `role` (`'reporter' \| 'operator'`), `created_at` (`timestamptz`). RLS: authenticated users can `SELECT` only their own row. |

Errors (JSON/Form Action error shape `{"error":{"code":"...","message":"...","fields":[...]}}`):

| Code                  | HTTP  | Case                                |
| --------------------- | ----- | ----------------------------------- |
| `INVALID_CREDENTIALS` | `400` | Wrong email or password on login.   |
| `EMAIL_TAKEN`         | `400` | Email already registered on signup. |

## 6. Failure modes and limits

| Case                                                         | Behavior                                                                                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Expired session cookie                                       | `safeGetSession()` returns `{ session: null, user: null }`; protected actions return HTTP `401` or redirect to `/auth/login`. |
| User tries to `UPDATE public.profiles SET role = 'operator'` | Blocked by PostgreSQL RLS (no `UPDATE` policy exists on `public.profiles`).                                                   |

## 7. Security and privacy

Inherits [`system.md`](system.md) Section 4. Passwords are never stored or logged by SvelteKit; they are passed directly to Supabase Auth over HTTPS.

## 8. Verification

- Unit (ran 2026-12-29): Passed (`node --test src/lib/validation/auth.test.js src/lib/validation/redirect.test.js`) verifying email normalization, password minimum length, exclusion of client `role` input, and open-redirect protection in `sanitizeNextPath()`.
- Static & Build (ran 2026-12-29): Passed `npm run lint`, `npm run check`, and `npm run build` with zero errors; verified `POST`-only logout and `onAuthStateChange` teardown.
- Manual (not run yet): Live Supabase Auth registration, login, operator promotion via SQL, and logout walkthrough.

## 9. Open items

| #   | Item                                                                                                      | Evidence                   | Check by                      | Who decides      | Status |
| --- | --------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------- | ---------------- | ------ |
| 1   | Confirm whether email confirmation in Supabase Auth should be disabled for easier portfolio demo signups. | assumed (disable for demo) | During Supabase project setup | Portfolio Author | open   |
