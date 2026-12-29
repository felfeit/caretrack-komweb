# PRD-02: Realtime Report Tracking and Status Update

Status: built on `development` · Last updated: 2026-12-29
Owner: Portfolio Author
Source: CARETRACK Portfolio Specification
Related: TRD [`../trd/02-realtime-report-tracking-and-status-update.md`](../trd/02-realtime-report-tracking-and-status-update.md)

## 1. Overview

Realtime Report Tracking and Status Update lets users view and filter facility damage reports, lets Facility Operators advance report status (`open`, `in_progress`, `resolved`), and syncs changes across open browsers in real time.

## 2. Problem

Without live updates, reporters must manually refresh the page to see whether an operator started or finished a repair, and operators can act on stale report lists.

## 3. Goals and non-goals

| Goals                                                                                    | Non-goals                                                                     |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| G1. Display reports with loading, empty, and error states plus photo thumbnails.         | NG1. Full-text search or date-range analytics dashboards.                     |
| G2. Filter reports by status (`all`, `open`, `in_progress`, `resolved`).                 | NG2. Infinite scroll or cursor pagination (limit to latest 50 items for MVP). |
| G3. Let Facility Operators update report status (`open` -> `in_progress` -> `resolved`). | NG3. Custom workflow states beyond the three defined statuses.                |
| G4. Push new reports and status updates to all connected clients via Supabase Realtime.  | NG4. Push notifications when the browser tab is closed.                       |

## 4. Users

| User              | What they do                                                                    | What they need                                           |
| ----------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Facility Operator | Filters active reports and clicks the status button to advance repair progress. | Fast one-click status updates and live incoming reports. |
| Campus Reporter   | Views the report list to track repair status.                                   | Automatic live updates without refreshing the browser.   |

## 5. Current and expected behavior

Today:

- Implemented on `/reports` with `Sidebar.svelte`, 4 Realtime-synced KPI barcode cards (`Total Reports`, `Open`, `In Progress`, `Resolved`), `StatusFilter.svelte`, client-side search (`⌘K`), `ReportCard.svelte`, `PhotoModal.svelte`, and Supabase Realtime subscription on `public.reports`.

Expected:

- Opening the page loads reports via SSR (`+page.server.js`) and subscribes to Supabase Realtime changes on `public.reports`.
- Changing the status filter updates the displayed list immediately.
- When an `operator` clicks the status button on a report, SvelteKit sends the update to Supabase.
- PostgreSQL broadcasts the change via Realtime, and all open browsers update that report's status badge automatically.

## 6. User stories

- As a Facility Operator, I want to filter reports by `open` or `in_progress` so that I can focus on active repairs.
- As a Facility Operator, I want to advance a report's status with one click so that the repair workflow stays current.
- As a Campus Reporter, I want to see status changes appear live on my screen so that I do not have to refresh the page.

## 7. Requirements

### Functional

| ID   | Requirement                                                                                                                                    | Priority | Acceptance criteria                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| FR-1 | The page must load reports from `public.reports` ordered by `created_at DESC` and support filtering by `status`.                               | Must     | Given existing reports, when a user opens the page or selects a status filter, then only matching reports are displayed.                |
| FR-2 | The UI must display a clear empty state when no reports match the active filter.                                                               | Must     | Given zero matching reports, when the list renders, then an empty state message is shown.                                               |
| FR-3 | Facility Operators must be able to update `status` to `open`, `in_progress`, or `resolved` via a Form Action or `PATCH /api/reports/[id]`.     | Must     | Given an authenticated `operator`, when they click the status button, then `public.reports.status` and `updated_at` update in Postgres. |
| FR-4 | Connected browsers must receive `INSERT`, `UPDATE`, and `DELETE` events on `public.reports` via Supabase Realtime and update local state live. | Must     | Given two open browser tabs, when Tab A submits or updates a report, then Tab B reflects the change within 2 seconds without reload.    |

### Non-functional

| ID    | Requirement                                                                        | Priority | How we check it                                           |
| ----- | ---------------------------------------------------------------------------------- | -------- | --------------------------------------------------------- |
| NFR-1 | Realtime subscriptions must clean up on component unmount to prevent memory leaks. | Must     | Code review of `$effect` / `onDestroy` cleanup.           |
| NFR-2 | Report text (`title`, `location`) must be safely escaped by Svelte templates.      | Must     | Code review confirming zero `{@html}` usage on user data. |

## 8. Constraints and assumptions

| #   | Constraint or assumption                                                                                                     | Evidence                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| C1  | Supabase Realtime must include `public.reports` in the `supabase_realtime` publication (configured in `001_init.sql`).       | Platform requirement                              |
| C2  | Only users with `role = 'operator'` can see and execute status update controls; PostgreSQL RLS enforces this on the backend. | `PRD-03` & [`../trd/system.md`](../trd/system.md) |

## 9. Success metrics

| Metric                             | Today                                  | Target                   | How measured                 |
| ---------------------------------- | -------------------------------------- | ------------------------ | ---------------------------- |
| Cross-tab Realtime sync latency    | Built and unit-tested on `development` | `< 2 seconds` (proposed) | Two-browser manual test      |
| Unauthorized status update blocked | Built and unit-tested on `development` | 100% rejected (proposed) | Test with `reporter` account |

## 10. Scope and delivery

In scope:

- SSR initial load, client-side status filter, Operator status update handler (`/api/reports/[id]` and Form Action), and Supabase Realtime subscription.

Out of scope:

- Report creation (`PRD-01`) and authentication screens (`PRD-03`).

## 11. Decisions

| Decision                                            | Why                                                                | Alternatives rejected                                              |
| --------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Use SSR initial load + client Realtime subscription | Fast first paint with SEO-friendly HTML, followed by live updates. | Client-only `onMount` fetch with loading spinner on initial visit. |

## 12. Open questions and assumptions

| #   | Question or assumption                                                                                                                                  | Who decides      | Status                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------- |
| Q1  | Should Realtime updates respect the active status filter immediately (for example, moving an item out of the `open` tab when changed to `in_progress`)? | Portfolio Author | resolved (yes, implemented in `reconcileReportEvent`) |
