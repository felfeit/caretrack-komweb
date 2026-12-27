# PRD-03: Authentication and Role-Based Access

Status: draft · Last updated: 2026-12-27 Owner: Portfolio Author Source: CARETRACK Portfolio Specification Related: TRD `../trd/03-auth-and-roles.md`

## 1. Overview

Authentication and Role-Based Access controls who can submit damage reports and who can update repair status. Users sign in with Supabase Auth, and PostgreSQL Row Level Security (RLS) enforces permissions between `reporter` and `operator` roles.

## 2. Problem

Without authentication and roles, any visitor can mark a broken facility as `selesai` or submit anonymous spam reports.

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

- No authentication, session cookies, or role checks exist yet.

Expected:

- Visitors can view the login/register page at `/login`.
- Signing up creates an `auth.users` account and automatically inserts a `profiles` row with `role = 'reporter'`.
- Signed-in `reporter` users can submit reports but do not see status update buttons.
- Signed-in `operator` users see status update buttons and can advance report statuses.

## 6. User stories

- As a Campus Reporter, I want to register and log in so that my damage reports are linked to my account.
- As a Facility Operator, I want only authorized operators to change repair status so that report progress stays trustworthy.

## 7. Requirements

### Functional

| ID   | Requirement                                                                                               | Priority | Acceptance criteria                                                                                                                        |
| ---- | --------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-1 | Users must be able to register, log in, and log out via `/login` using email and password.                | Must     | Given valid credentials, when a user logs in, then an HTTP-only session cookie is set and they are redirected to `/`.                      |
| FR-2 | Every new user must automatically receive a `profiles` record with `role = 'reporter'`.                   | Must     | Given a new signup, when `auth.users` inserts a row, then a database trigger creates a matching `profiles` row with `role = 'reporter'`.   |
| FR-3 | The UI and PostgreSQL RLS must restrict `UPDATE` on `laporan` to users with `profiles.role = 'operator'`. | Must     | Given a `reporter` account, when they attempt to update a report status, then the UI hides the button and PostgreSQL RLS blocks the query. |

### Non-functional

| ID    | Requirement                                                                              | Priority | How we check it                       |
| ----- | ---------------------------------------------------------------------------------------- | -------- | ------------------------------------- |
| NFR-1 | Sessions must be validated server-side via `supabase.auth.getUser()` in SvelteKit hooks. | Must     | Code review of `src/hooks.server.ts`. |

## 8. Constraints and assumptions

| \#  | Constraint or assumption                                           | Evidence                   |
| --- | ------------------------------------------------------------------ | -------------------------- |
| C1  | Use `@supabase/ssr` for secure cookie-based sessions in SvelteKit. | Supabase official guidance |

## 9. Success metrics

| Metric                          | Today     | Target                 | How measured                  |
| ------------------------------- | --------- | ---------------------- | ----------------------------- |
| Auth flow (signup/login/logout) | Not built | 100% working           | Manual browser test           |
| RLS role enforcement            | Not built | 0 unauthorized updates | Direct API test as `reporter` |

## 10. Scope and delivery

In scope:

- `/login` page, `src/hooks.server.ts` session handling, `profiles` table + signup trigger, and RLS policies.

Out of scope:

- OAuth providers and role management dashboard.

## 11. Decisions

| Decision                                  | Why                                                                              | Alternatives rejected                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Database trigger to create `profiles` row | Guarantees every `auth.users` account has a role without relying on client code. | Inserting into `profiles` from the frontend after signup. |

## 12. Open questions and assumptions

| \#  | Question or assumption                                                                                | Who decides      | Status |
| --- | ----------------------------------------------------------------------------------------------------- | ---------------- | ------ |
| Q1  | Should portfolio visitors have a quick "Demo Reporter" / "Demo Operator" credential hint on `/login`? | Portfolio Author | open   |
