# TRD-02: Realtime Report Tracking and Status Update

Status: proposed · Last verified: 2026-12-27 (verified against SvelteKit + Supabase architecture) Code: `src/routes/+page.server.ts` (planned), `src/routes/+page.svelte` (planned), `src/lib/components/ReportList.svelte` (planned) Source: PRD `../prd/02-report-tracking-status.md`

## 1. Purpose and scope

This document defines the technical design for loading, filtering, updating status, and syncing `laporan` records in real time. It covers PRD-02 requirements FR-1 through FR-4 and NFR-1 through NFR-2. Out of scope: report submission (`TRD-01`) and login/signup (`TRD-03`).

## 2. How it works today

None. This is a greenfield SvelteKit + Supabase implementation.

## 3. Requirements

| ID  | Requirement                                                                                                                        | PRD        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| F1  | Load initial `laporan` rows (ordered by `created_at DESC`) in `src/routes/+page.server.ts`.                                        | FR-1       |
| F2  | Filter reports reactively in Svelte using `$derived` based on the selected status (`all`, `baru`, `diproses`, `selesai`).          | FR-1, FR-2 |
| F3  | Implement `updateStatus` Form Action in `src/routes/+page.server.ts` validating positive integer `id` and allowed status values.   | FR-3       |
| F4  | Subscribe to `postgres_changes` (`INSERT`, `UPDATE`) on `public.laporan` in `+page.svelte` and merge payloads into reactive state. | FR-4       |
| N1  | Call `supabase.removeChannel(channel)` on component cleanup.                                                                       | NFR-1      |

## 4. Design

![Realtime Report Tracking and Status Update Architecture](./assets/realtime-report-tracking-and-status-update-flow.png)

Key decisions:

- **Client-side `$derived` filtering over Realtime state.** Keep the active report array in Svelte `$state`, apply Realtime `INSERT`/`UPDATE` patches to it, and derive the filtered view with `$derived`. Rejected re-fetching the entire table on every Realtime event to minimize database load.
- **Database publication for Realtime.** Enable `ALTER PUBLICATION supabase_realtime ADD TABLE laporan;` in the SQL migration so PostgreSQL streams row changes.

## 5. Interfaces

| Item                       | Detail                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `load` (`+page.server.ts`) | Returns `{ reports, userRole }` from Supabase.                                                                                                                     |
| `actions.updateStatus`     | Accepts `FormData` (`id`, `status`). Validates `status` in `["baru", "diproses", "selesai"]`. Executes `supabase.from('laporan').update({ status }).eq('id', id)`. |
| Realtime channel           | Channel `laporan-changes` listening to `event: '*'`, `schema: 'public'`, `table: 'laporan'`.                                                                       |

Errors:

| Code               | HTTP  | Case                                                           |
| ------------------ | ----- | -------------------------------------------------------------- |
| `VALIDATION_ERROR` | `400` | Invalid `id` or `status` outside allowed list.                 |
| `FORBIDDEN`        | `403` | Non-operator attempts to call `updateStatus` (blocked by RLS). |
| `NOT_FOUND`        | `404` | Target `id` does not exist.                                    |

## 6. Failure modes and limits

| Case                                              | Behavior                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Realtime WebSocket disconnects                    | Supabase client auto-reconnects; UI still updates via Form Action response on the acting browser. |
| Duplicate `INSERT` event if optimistic UI is used | Deduplicate by `report.id` when merging Realtime `INSERT` payloads into `$state`.                 |

## 7. Security and privacy

Inherits `trd/system.md` Section 4. Even if a `reporter` manually crafts a `POST ?/updateStatus` request, PostgreSQL RLS rejects the `UPDATE` because `profiles.role !== 'operator'`.

## 8. Verification

Checks below are planned and not yet run:

- Integration: Open two browser windows (Window A as `operator`, Window B as `reporter`). Update a report status in Window A and verify Window B updates live without reload.
- Security: Attempt `updateStatus` as a `reporter` and confirm rejection.

## 9. Open items

| \#  | Item                                                                             | Evidence                     | Check by                       | Who decides      | Status |
| --- | -------------------------------------------------------------------------------- | ---------------------------- | ------------------------------ | ---------------- | ------ |
| 1   | Confirm whether `DELETE` events should also be handled in the Realtime listener. | assumed (yes, simple filter) | Before building `+page.svelte` | Portfolio Author | open   |
