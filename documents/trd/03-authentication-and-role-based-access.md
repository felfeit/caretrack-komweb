# TRD-03: Authentication and Role-Based Access

Status: proposed · Last verified: 2026-12-27 (verified against SvelteKit + Supabase architecture) Code: `src/hooks.server.ts` (planned), `src/routes/login/+page.svelte` (planned), `src/routes/login/+page.server.ts` (planned), `supabase/migrations/001_init.sql` (planned) Source: PRD `../prd/03-auth-and-roles.md`

## 1. Purpose and scope

This document defines the technical design for Supabase Auth session management in SvelteKit and PostgreSQL RLS role enforcement. It covers PRD-03 requirements FR-1 through FR-3 and NFR-1. Out of scope: report submission (`TRD-01`) and Realtime tracking (`TRD-02`).

## 2. How it works today

None. This is a greenfield SvelteKit + Supabase implementation.

## 3. Requirements

| ID  | Requirement                                                                                                                                  | PRD         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| F1  | Configure `createServerClient` from `@supabase/ssr` inside `src/hooks.server.ts` and expose `safeGetSession()` on `event.locals`.            | FR-1, NFR-1 |
| F2  | Implement `login`, `register`, and `logout` Form Actions in `src/routes/login/+page.server.ts`.                                              | FR-1        |
| F3  | Create PostgreSQL trigger `on_auth_user_created` to insert `(NEW.id, 'reporter')` into `public.profiles`.                                    | FR-2        |
| F4  | Define RLS policies on `public.laporan` checking `EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'operator')` for `UPDATE`. | FR-3        |

## 4. Design

![Authentication and Role-Based Access Architecture](./assets/authentication-and-role-based-access-flow.png)

Key decisions:

- **Validate sessions with `auth.getUser()` instead of `getSession()`.** On the server, `getSession()` reads the cookie without verifying it against Supabase Auth. Calling `getUser()` guarantees the JWT is valid and not spoofed.
- **Database trigger for `profiles`.** A `SECURITY DEFINER` PostgreSQL trigger automatically populates `profiles` on signup so users cannot self-assign `role = 'operator'`.

## 5. Interfaces

| Item                               | Detail                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks.server.ts`              | Attaches `event.locals.supabase` and `event.locals.safeGetSession()`.                                                                 |
| `src/routes/login/+page.server.ts` | Form Actions: `login`, `register`, `logout`.                                                                                          |
| `public.profiles`                  | Columns: `id` (`uuid`), `role` (`'reporter' \| 'operator'`). RLS: users can `SELECT` their own profile; no client `UPDATE` on `role`. |

Errors:

| Code                  | HTTP  | Case                                |
| --------------------- | ----- | ----------------------------------- |
| `INVALID_CREDENTIALS` | `400` | Wrong email or password on login.   |
| `EMAIL_TAKEN`         | `400` | Email already registered on signup. |

## 6. Failure modes and limits

| Case                                                  | Behavior                                                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Expired session cookie                                | `safeGetSession()` returns `{ session: null, user: null }`; protected actions return HTTP `401` or redirect to `/login`. |
| User tries to `UPDATE profiles SET role = 'operator'` | Blocked by PostgreSQL RLS (no `UPDATE` policy on `profiles`).                                                            |

## 7. Security and privacy

Inherits `trd/system.md` Section 4. Passwords are never stored or logged by SvelteKit; they are passed directly to Supabase Auth over HTTPS.

## 8. Verification

Checks below are planned and not yet run:

- Integration: Register a new user, verify `profiles` row has `role = 'reporter'`, promote a second test user to `operator` via SQL, and test permissions for both accounts.
- Security: Confirm `reporter` cannot update `laporan.status` or `profiles.role`.

## 9. Open items

| \#  | Item                                                                                                      | Evidence                   | Check by                      | Who decides      | Status |
| --- | --------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------- | ---------------- | ------ |
| 1   | Confirm whether email confirmation in Supabase Auth should be disabled for easier portfolio demo signups. | assumed (disable for demo) | During Supabase project setup | Portfolio Author | open   |
