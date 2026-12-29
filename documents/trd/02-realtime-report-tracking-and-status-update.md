# TRD-02: Realtime Report Tracking and Status Update

Status: built on branch `development` · Last verified: 2026-12-29 (ran unit tests, `npm run lint`, `npm run check`, and `npm run build`)
Code: `src/lib/server/reports.js`, `src/lib/realtime/reports.js`, `src/routes/api/reports/`, `src/routes/reports/+page.{server.js,svelte}`, `src/lib/components/{Sidebar,StatusFilter,ReportCard,PhotoModal}.svelte`
Source: PRD [`../prd/02-realtime-report-tracking-and-status-update.md`](../prd/02-realtime-report-tracking-and-status-update.md)

## 1. Purpose and scope

This document defines the technical design for loading, filtering, updating status, and syncing `public.reports` records in real time. It covers PRD-02 requirements FR-1 through FR-4 and NFR-1 through NFR-2.

Out of scope: report submission (`TRD-01`) and login/signup (`TRD-03`).

## 2. How it works today

Implemented on `/reports` (`src/routes/reports/+page.{server.js,svelte}`) with `getReportCounts()`, `Sidebar.svelte`, `StatusFilter.svelte`, search (`⌘K`), `PATCH`/`DELETE /api/reports/[id]`, and Realtime sync (`reconcileReportEvent` and `reconcileReportCounts`).

## 3. Requirements

| ID  | Requirement                                                                                                                                                      | PRD        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| F1  | Load initial `public.reports` rows (ordered by `created_at DESC`) and global KPI counts in `src/routes/reports/+page.server.js` and `GET /api/reports`.          | FR-1       |
| F2  | Filter reports by status (`all`, `open`, `in_progress`, `resolved`) and client-side search in Svelte using `$derived`.                                           | FR-1, FR-2 |
| F3  | Implement `actions.updateStatus` and `PATCH /api/reports/[id]` validating positive integer `id` and allowed `status` values (`open`, `in_progress`, `resolved`). | FR-3       |
| F4  | Subscribe to `postgres_changes` (`INSERT`, `UPDATE`, `DELETE`) on `public.reports` in `src/routes/reports/+page.svelte` and reconcile list and KPI state.        | FR-4       |
| N1  | Call `supabase.removeChannel(channel)` on component cleanup (`$effect` cleanup).                                                                                 | NFR-1      |

## 4. Design

![Realtime Report Tracking and Status Update Architecture](../architecture/3-realtime-report-tracking-and-status-update.png)

Key decisions:

- **Client-side `$derived` filtering over Realtime state.** Keep active reports in Svelte `$state`, merge Realtime `INSERT`, `UPDATE`, and `DELETE` payloads, and derive the filtered list with `$derived`. Rejected full table re-fetches per event to reduce DB load.
- **Database publication for Realtime.** Run `ALTER PUBLICATION supabase_realtime ADD TABLE public.reports;` in `supabase/migrations/001_init.sql` so PostgreSQL streams row changes directly.

## 5. Interfaces

| Item                               | Detail                                                                                                                                                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `load` (`reports/+page.server.js`) | Returns `{ reports, activeFilter, loadError, counts, statusById, openNewModal }` queried from `public.reports` ordered by `created_at DESC`, and redirects unauthenticated `?new=1` visits to `/auth/login?next=%2Freports%3Fnew%3D1`. |
| `GET /api/reports`                 | Owner: `src/routes/api/reports/+server.js`. Optional `?status=` (`open`, `in_progress`, `resolved`). Returns `{"data":[...]}`.                                                                                                         |
| `GET /api/reports/[id]`            | Owner: `src/routes/api/reports/[id]/+server.js`. Returns a single report in `{"data":{...}}` or `404`.                                                                                                                                 |
| `PATCH /api/reports/[id]`          | Owner: `src/routes/api/reports/[id]/+server.js`. Validates `status` in `["open", "in_progress", "resolved"]`. Updates `public.reports` (`trg_reports_updated_at` refreshes `updated_at`).                                              |
| `DELETE /api/reports/[id]`         | Owner: `src/routes/api/reports/[id]/+server.js`. Deletes report (permitted for `operator` or report owner by RLS) and removes associated `photo_path` from `report-photos`.                                                            |
| `actions.updateStatus`             | Owner: `src/routes/reports/+page.server.js`. Accepts `FormData` (`id`, `status`). Validates `status` in `["open", "in_progress", "resolved"]` and executes `supabase.from('reports').update({ status }).eq('id', id)`.                 |
| Realtime channel                   | Channel `reports-changes` listening to `event: '*'`, `schema: 'public'`, `table: 'reports'`.                                                                                                                                           |

Errors (JSON format `{"error":{"code":"...","message":"...","fields":[...]}}`):

| Code               | HTTP  | Case                                                     |
| ------------------ | ----- | -------------------------------------------------------- |
| `UNAUTHORIZED`     | `401` | Unauthenticated user calls a mutating endpoint.          |
| `VALIDATION_ERROR` | `400` | Invalid `id` or `status` outside allowed list.           |
| `FORBIDDEN`        | `403` | Non-operator attempts to update status (blocked by RLS). |
| `NOT_FOUND`        | `404` | Target `id` does not exist.                              |

## 6. Failure modes and limits

| Case                                              | Behavior                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Realtime WebSocket disconnects                    | Supabase client auto-reconnects; UI still updates via Form Action response on the acting browser. |
| Duplicate `INSERT` event if optimistic UI is used | Deduplicate by `report.id` when merging Realtime `INSERT` payloads into `$state`.                 |

## 7. Security and privacy

Inherits [`system.md`](system.md) Section 4. Even if a `reporter` manually crafts a `POST ?/updateStatus` or `PATCH /api/reports/[id]` request, PostgreSQL RLS rejects the `UPDATE` because `public.is_operator()` returns `false`.

## 8. Verification

- Unit (ran 2026-12-29): Passed (`node --test src/lib/realtime/reports.test.js src/lib/server/reports.test.js`) covering Realtime `INSERT`/`UPDATE`/`DELETE` list and KPI count reconciliation, filter validation, operator-only status updates, and owner/operator delete cleanup.
- Static & Build (ran 2026-12-29): Passed `npm run lint`, `npm run check`, and `npm run build` with zero errors.
- Manual (not run yet): Two-window live Realtime sync and operator vs reporter `PATCH /api/reports/[id]` walkthrough.

## 9. Open items

| #   | Item                                                                             | Evidence                                                          | Check by                | Who decides      | Status   |
| --- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------- | ---------------- | -------- |
| 1   | Confirm whether `DELETE` events should also be handled in the Realtime listener. | implemented in `reconcileReportEvent` and `reconcileReportCounts` | Verified via unit tests | Portfolio Author | resolved |
