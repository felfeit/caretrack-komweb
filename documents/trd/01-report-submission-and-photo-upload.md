# TRD-01: Report Submission and Photo Upload

Status: built on branch `development` · Last verified: 2026-12-29 (ran unit tests, `npm run lint`, `npm run check`, and `npm run build`)
Code: `src/lib/server/reports.js`, `src/lib/validation/reports.js`, `src/routes/api/reports/+server.js`, `src/routes/reports/+page.server.js`, `src/lib/components/ReportForm.svelte`
Source: PRD [`../prd/01-report-submission-and-photo-upload.md`](../prd/01-report-submission-and-photo-upload.md)

## 1. Purpose and scope

This document defines the technical design for submitting facility damage reports with optional photo evidence using SvelteKit server handlers and Supabase Storage. It covers PRD-01 requirements FR-1 through FR-4 and NFR-1 through NFR-2.

Out of scope: list rendering, Realtime sync (`TRD-02`), and login flows (`TRD-03`).

## 2. How it works today

Implemented on `/reports` via the centered `ReportForm.svelte` modal (opened by `+ New Report` or `/reports?new=1`), `actions.create` in `src/routes/reports/+page.server.js`, `POST /api/reports`, and `src/lib/server/reports.js` backed by `public.reports` and the `report-photos` Storage bucket.

## 3. Requirements

| ID  | Requirement                                                                                                                                            | PRD        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| F1  | Validate trimmed `title` (1-120 chars) and `location` (1-80 chars) in `actions.create` (`src/routes/reports/+page.server.js`) and `POST /api/reports`. | FR-1, FR-2 |
| F2  | Validate optional `photo` file (`image/jpeg`, `image/png`, `image/webp`, `<= 5 MB`) and upload to `report-photos` at `{user_id}/{uuid}.{ext}`.         | FR-3, FR-4 |
| F3  | Insert `{ user_id, title, location, status: 'open', photo_url, photo_path }` into `public.reports` using the authenticated Supabase server client.     | FR-1, FR-3 |
| N1  | Use SvelteKit `{@attach enhance(...)}` in `ReportForm.svelte` for no-reload modal submission and loading states.                                       | NFR-1      |

## 4. Design

![Report Submission and Photo Upload Architecture](../architecture/2-report-submission-and-photo-upload.png)

Key decisions:

- **Shared server-side validation for Form Actions and `POST /api/reports`.** Keeps text validation, file validation, Storage upload, and DB insert consistent across browser form submits and JSON/multipart API requests. Rejected direct unvalidated client uploads to Storage.
- **UUID filenames with `photo_path` tracking.** Store files under `{user_id}/{crypto.randomUUID()}.{ext}` to prevent filename collisions and path traversal, and persist both `photo_url` and `photo_path` for deterministic Storage cleanup. Rejected using original user filenames.

## 5. Interfaces

| Item                   | Detail                                                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actions.create`       | Owner: `src/routes/reports/+page.server.js`. Accepts `FormData` (`title`, `location`, optional `photo`). Returns `{ data }` or `fail(400/401/500, { error: { code, message, fields } })`. |
| `POST /api/reports`    | Owner: `src/routes/api/reports/+server.js`. Accepts JSON or `multipart/form-data` (`title`, `location`, optional `photo`). Returns HTTP `201` with `{"data":...}` or standard error JSON. |
| Bucket `report-photos` | Owner: Supabase Storage. Public read (`public = true`), max `5 MB`, allowed MIME types `image/jpeg`, `image/png`, `image/webp`. Authenticated `INSERT` restricted to `{user_id}/`.        |

Errors (JSON format `{"error":{"code":"...","message":"...","fields":[...]}}`):

| Code               | HTTP  | Case                                                                        |
| ------------------ | ----- | --------------------------------------------------------------------------- |
| `UNAUTHORIZED`     | `401` | Unauthenticated user attempts to submit a report.                           |
| `VALIDATION_ERROR` | `400` | Invalid `title`, `location`, unsupported image MIME type, or file `> 5 MB`. |
| `STORAGE_ERROR`    | `500` | Supabase Storage upload fails; abort `public.reports` insert.               |

## 6. Failure modes and limits

| Case                                        | Behavior                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Photo upload succeeds but DB `INSERT` fails | Delete the orphaned object from `report-photos` using `photo_path` in a cleanup catch block and return `500`. |
| File size exceeds 5 MB                      | Server checks `file.size > 5 * 1024 * 1024` before uploading and returns HTTP `400` (`VALIDATION_ERROR`).     |

## 7. Security and privacy

Inherits [`system.md`](system.md) Section 4. Storage RLS policies restrict `INSERT` to `bucket_id = 'report-photos' AND (storage.foldername(name))[1] = auth.uid()::text`. Database RLS requires `auth.uid() = user_id AND status = 'open'`.

## 8. Verification

- Unit (ran 2026-12-29): Passed (`node --test src/lib/validation/reports.test.js src/lib/server/reports.test.js`) covering trim/length validation, photo MIME/5 MB rules, `{user_id}/{uuid}.{ext}` paths, and Storage rollback on DB insert failure.
- Static & Build (ran 2026-12-29): Passed `npm run lint`, `npm run check`, and `npm run build` with zero errors.
- Manual (not run yet): Live browser preview, Supabase Storage upload, and error-path submission walkthrough.

## 9. Open items

| #   | Item                                                           | Evidence                     | Check by                            | Who decides      | Status |
| --- | -------------------------------------------------------------- | ---------------------------- | ----------------------------------- | ---------------- | ------ |
| 1   | Decide whether to compress images on the client before upload. | assumed (not needed for MVP) | Before building `ReportForm.svelte` | Portfolio Author | open   |
