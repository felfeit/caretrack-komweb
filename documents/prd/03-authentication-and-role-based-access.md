# PRD-03: Authentication and Role-Based Access

Status: built on `development` · Last updated: 2026-12-29
Owner: Portfolio Author
Source: CARETRACK Portfolio Specification
Related: TRD [`../trd/03-authentication-and-role-based-access.md`](../trd/03-authentication-and-role-based-access.md)

## 1. Overview

Authentication and Role-Based Access controls who can submit damage reports and who can update repair status. Users sign in with Supabase Auth, and PostgreSQL Row Level Security (RLS) enforces permissions between `reporter` and `operator` roles.

## 2. Problem

Without authentication and roles, any visitor can mark a broken facility as `resolved` or submit anonymous spam reports.

## 3. Goals and non-goals

| Goals                                                                           | Non-goals                                                                               |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| G1. Let users sign up, sign in, and sign out with email and password.           | NG1. OAuth social logins (Google/GitHub) in MVP.                                        |
| G2. Assign `reporter` as the default role for all new accounts.                 | NG2. Admin UI for managing user roles (operators are promoted via SQL/Supabase Studio). |
| G3. Restrict status updates (`PATCH`/`UPDATE`) strictly to `operator` accounts. | NG3. Password reset email customization.                                                |

## 4. Users

| User                           | What they do                                             | What they need                                                       |
| ------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------- |
| Campus Reporter (`reporter`)   | Signs in to submit new reports and view repair progress. | Simple login/register flow; cannot see or trigger operator controls. |
| Facility Operator (`operator`) | Signs in to review reports and update repair status.     | Visible status action buttons and secure operator session.           |

## 5. Current and expected behavior

Today:

- Implemented across `/auth/login`, `/auth/register`, `POST /auth/logout`, `src/hooks.server.js`, `src/lib/validation/redirect.js`, `public.profiles`, the `on_auth_user_created` trigger, and PostgreSQL RLS policies.

Expected:

- Visitors can open `/auth/login` or `/auth/register`, with safe `?next=` redirect support defaulting to `/reports`.
- Unauthenticated visits to `/reports?new=1` redirect to `/auth/login?next=%2Freports%3Fnew%3D1`.
- Signing up creates an `auth.users` account and inserts a `public.profiles` row (`id`, `email`, `role = 'reporter'`, `created_at`).
- Signed-in `reporter` users can submit reports into `public.reports` and delete their own reports, but cannot see status update buttons.
- Signed-in `operator` users see status update buttons and can advance report statuses or delete reports.

## 6. User stories

- As a Campus Reporter, I want to register and log in so that my damage reports are linked to my account.
- As a Facility Operator, I want only authorized operators to change repair status so that report progress stays trustworthy.

## 7. Requirements

### Functional

| ID   | Requirement                                                                                                                                | Priority | Acceptance criteria                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-1 | Users must be able to register, log in, and log out via `/auth/register`, `/auth/login`, and `POST /auth/logout` using email and password. | Must     | Given valid credentials, when a user logs in, then an HTTP-only session cookie is set and they are redirected to `/reports` (or a safe `?next=` path). |
| FR-2 | Every new user must automatically receive a `public.profiles` record with `role = 'reporter'`.                                             | Must     | Given a new signup, when `auth.users` inserts a row, then `on_auth_user_created` inserts `(new.id, new.email, 'reporter')` into `public.profiles`.     |
| FR-3 | The UI and PostgreSQL RLS must restrict `UPDATE` on `public.reports` to users with `public.profiles.role = 'operator'`.                    | Must     | Given a `reporter` account, when they attempt to update a report status, then the UI hides the control and PostgreSQL RLS rejects the update query.    |

### Non-functional

| ID    | Requirement                                                                              | Priority | How we check it                       |
| ----- | ---------------------------------------------------------------------------------------- | -------- | ------------------------------------- |
| NFR-1 | Sessions must be validated server-side via `supabase.auth.getUser()` in SvelteKit hooks. | Must     | Code review of `src/hooks.server.js`. |

## 8. Constraints and assumptions

| #   | Constraint or assumption                                           | Evidence                   |
| --- | ------------------------------------------------------------------ | -------------------------- |
| C1  | Use `@supabase/ssr` for secure cookie-based sessions in SvelteKit. | Supabase official guidance |

## 9. Success metrics

| Metric                          | Today                                  | Target                            | How measured                  |
| ------------------------------- | -------------------------------------- | --------------------------------- | ----------------------------- |
| Auth flow (signup/login/logout) | Built and unit-tested on `development` | 100% working (proposed)           | Manual browser test           |
| RLS role enforcement            | Built and unit-tested on `development` | 0 unauthorized updates (proposed) | Direct API test as `reporter` |

## 10. Scope and delivery

In scope:

- `/auth/login`, `/auth/register`, `POST /auth/logout`, `src/hooks.server.js` session handling, `sanitizeNextPath()`, `public.profiles` table + signup trigger, and RLS policies.

Out of scope:

- OAuth providers and role management dashboard.

## 11. Decisions

| Decision                                         | Why                                                                                     | Alternatives rejected                                  |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Database trigger to create `public.profiles` row | Guarantees every `auth.users` account has a role without relying on client-side writes. | Inserting into `public.profiles` from the frontend UI. |

## 12. Open questions and assumptions

| #   | Question or assumption                                                                                     | Who decides      | Status |
| --- | ---------------------------------------------------------------------------------------------------------- | ---------------- | ------ |
| Q1  | Should portfolio visitors have a quick "Demo Reporter" / "Demo Operator" credential hint on `/auth/login`? | Portfolio Author | open   |
