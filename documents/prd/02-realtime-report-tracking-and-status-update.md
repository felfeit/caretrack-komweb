# PRD-02: Realtime Report Tracking and Status Update

Status: draft · Last updated: 2026-12-27 Owner: Portfolio Author Source: CARETRACK Portfolio Specification Related: TRD `../trd/02-report-tracking-status.md`

## 1. Overview

Realtime Report Tracking and Status Update lets users view and filter facility damage reports, lets Facility Operators advance report status (`baru`, `diproses`, `selesai`), and syncs all changes across open browsers in real time.

## 2. Problem

Without live updates, reporters must manually refresh the page to see whether an operator has started or finished a repair, and operators may act on stale report lists.

## 3. Goals and non-goals

| Goals                                                                                   | Non-goals                                                                     |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| G1. Display reports with loading, empty, and error states plus photo thumbnails.        | NG1. Full-text search or date-range analytics dashboards.                     |
| G2. Filter reports by status (`all`, `baru`, `diproses`, `selesai`).                    | NG2. Infinite scroll or cursor pagination (limit to latest 50 items for MVP). |
| G3. Let Facility Operators update report status (`baru` -> `diproses` -> `selesai`).    | NG3. Custom workflow states beyond the three defined statuses.                |
| G4. Push new reports and status updates to all connected clients via Supabase Realtime. | NG4. Push notifications when the browser tab is closed.                       |

## 4. Users

| User              | What they do                                                                     | What they need                                           |
| ----------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Facility Operator | Filters pending reports and clicks the status button to advance repair progress. | Fast one-click status updates and live incoming reports. |
| Campus Reporter   | Views the report list to track repair status.                                    | Automatic live updates without refreshing the browser.   |

## 5. Current and expected behavior

Today:

- No SvelteKit report list, status filter, or Realtime subscription exists yet.

Expected:

- Opening the page loads reports via SSR (`+page.server.ts`) and subscribes to Supabase Realtime changes on `laporan`.
- Changing the status filter updates the displayed list immediately.
- When an Operator clicks the status button on a report, SvelteKit sends the update to Supabase.
- PostgreSQL broadcasts the change via Realtime, and all open browsers update that report's status badge automatically.

## 6. User stories

- As a Facility Operator, I want to filter reports by `baru` or `diproses` so that I can focus on active repairs.
- As a Facility Operator, I want to advance a report's status with one click so that the repair workflow stays current.
- As a Campus Reporter, I want to see status changes appear live on my screen so that I do not have to refresh the page.

## 7. Requirements

### Functional

| ID   | Requirement                                                                                                                           | Priority | Acceptance criteria                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| FR-1 | The page must load reports from `laporan` ordered by `created_at DESC` and support filtering by `status`.                             | Must     | Given existing reports, when a user opens the page or selects a status filter, then only matching reports are displayed.             |
| FR-2 | The UI must display a clear empty state when no reports match the active filter.                                                      | Must     | Given zero matching reports, when the list renders, then an empty state message is shown.                                            |
| FR-3 | Facility Operators must be able to update `status` to `baru`, `diproses`, or `selesai` via a SvelteKit Form Action.                   | Must     | Given an authenticated `operator`, when they click the status button, then `laporan.status` updates in PostgreSQL.                   |
| FR-4 | Connected browsers must receive `INSERT` and `UPDATE` events on `laporan` via Supabase Realtime and update local state automatically. | Must     | Given two open browser tabs, when Tab A submits or updates a report, then Tab B reflects the change within 2 seconds without reload. |

### Non-functional

| ID    | Requirement                                                                        | Priority | How we check it                                           |
| ----- | ---------------------------------------------------------------------------------- | -------- | --------------------------------------------------------- |
| NFR-1 | Realtime subscriptions must clean up on component unmount to prevent memory leaks. | Must     | Code review of `$effect` / `onDestroy` cleanup.           |
| NFR-2 | Report text (`judul`, `lokasi`) must be safely escaped by Svelte templates.        | Must     | Code review confirming zero `{@html}` usage on user data. |

## 8. Constraints and assumptions

| \#  | Constraint or assumption                                                                                                     | Evidence                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| C1  | Supabase Realtime must be enabled on the `laporan` table in the database publication (`supabase_realtime`).                  | Platform requirement       |
| C2  | Only users with `role = 'operator'` can see and execute status update controls; PostgreSQL RLS enforces this on the backend. | `PRD-03` & `trd/system.md` |

## 9. Success metrics

| Metric                             | Today     | Target        | How measured                 |
| ---------------------------------- | --------- | ------------- | ---------------------------- |
| Cross-tab Realtime sync latency    | Not built | `< 2 seconds` | Two-browser manual test      |
| Unauthorized status update blocked | Not built | 100% rejected | Test with `reporter` account |

## 10. Scope and delivery

In scope:

- SSR initial load, client-side status filter, Operator status update action, and Supabase Realtime subscription.

Out of scope:

- Report creation (`PRD-01`) and authentication screens (`PRD-03`).

## 11. Decisions

| Decision                                            | Why                                                                | Alternatives rejected                                              |
| --------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Use SSR initial load + client Realtime subscription | Fast first paint with SEO-friendly HTML, followed by live updates. | Client-only `onMount` fetch with loading spinner on initial visit. |

## 12. Open questions and assumptions

| \#  | Question or assumption                                                                                                                        | Who decides      | Status |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------ |
| Q1  | Should Realtime updates respect the active status filter immediately (e.g., moving an item out of the `baru` tab when changed to `diproses`)? | Portfolio Author | open   |
