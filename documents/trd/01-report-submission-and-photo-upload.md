# TRD-01: Report Submission and Photo Upload

Status: proposed · Last verified: 2026-12-27 (verified against SvelteKit + Supabase architecture) Code: `src/routes/+page.server.ts` (planned), `src/lib/components/ReportForm.svelte` (planned) Source: PRD `../prd/01-report-submission.md`

## 1. Purpose and scope

This document defines the technical design for submitting facility damage reports with optional photo evidence using SvelteKit Form Actions and Supabase Storage. It covers PRD-01 requirements FR-1 through FR-4 and NFR-1 through NFR-2. Out of scope: list rendering, Realtime sync (`TRD-02`), and login flows (`TRD-03`).

## 2. How it works today

None. This is a greenfield SvelteKit + Supabase implementation.

## 3. Requirements

| ID  | Requirement                                                                                                                               | PRD        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| F1  | Implement `create` Form Action in `src/routes/+page.server.ts` to validate `judul` (1–120 chars) and `lokasi` (1–80 chars).               | FR-1, FR-2 |
| F2  | Validate optional `photo` file (`image/jpeg`, `image/png`, `image/webp`, `<= 5 MB`) and upload to `report-photos/{user_id}/{uuid}.{ext}`. | FR-3, FR-4 |
| F3  | Insert `{ judul, lokasi, photo_url, user_id }` into `laporan` using the authenticated Supabase server client.                             | FR-1, FR-3 |
| N1  | Use SvelteKit `use:enhance` in `ReportForm.svelte` for no-reload submission and loading states.                                           | NFR-1      |

## 4. Design

![Report Submission and Photo Upload Architecture](./assets/report-submission-and-photo-upload-flow.png)

Key decisions:

- **SvelteKit Form Actions (`multipart/form-data`).** Handles both text fields and image files in one server request with built-in progressive enhancement. Rejected separate REST endpoints because Form Actions reduce boilerplate.
- **UUID filenames in Storage.** Store files under `{user_id}/{crypto.randomUUID()}.{ext}` to prevent filename collisions and path traversal. Rejected using original user filenames.

## 5. Interfaces

| Item                   | Detail                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actions.create`       | Owner: `src/routes/+page.server.ts`. Accepts `FormData` (`judul`, `lokasi`, optional `photo`). Returns `{ success: true }` or `fail(400, { error, fields })`. |
| Bucket `report-photos` | Owner: Supabase Storage. Public read; authenticated users can `INSERT` into their own `{user_id}/` folder.                                                    |

Errors:

| Code               | HTTP  | Case                                                                      |
| ------------------ | ----- | ------------------------------------------------------------------------- |
| `UNAUTHORIZED`     | `401` | Unauthenticated user attempts to submit a report.                         |
| `VALIDATION_ERROR` | `400` | Invalid `judul`, `lokasi`, unsupported image MIME type, or file `> 5 MB`. |
| `STORAGE_ERROR`    | `500` | Supabase Storage upload fails; abort DB insert.                           |

## 6. Failure modes and limits

| Case                                        | Behavior                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Photo upload succeeds but DB `INSERT` fails | Delete the orphaned file from `report-photos` in a cleanup catch block and return HTTP `500`. |
| File size exceeds 5 MB                      | Server checks `file.size > 5 * 1024 * 1024` before uploading and returns `fail(400)`.         |

## 7. Security and privacy

Inherits `trd/system.md` Section 4. Storage RLS policies restrict `INSERT` to `auth.uid()::text = (storage.foldername(name))[1]`.

## 8. Verification

Checks below are planned and not yet run:

- Unit: Validate helper functions for text trimming and file MIME/size checks.
- Integration: Submit valid text-only report, valid report + photo, invalid text, and oversized file.
- Manual: Confirm image preview renders before submit and uploaded photo displays in the report list.

## 9. Open items

| \#  | Item                                                           | Evidence                     | Check by                            | Who decides      | Status |
| --- | -------------------------------------------------------------- | ---------------------------- | ----------------------------------- | ---------------- | ------ |
| 1   | Decide whether to compress images on the client before upload. | assumed (not needed for MVP) | Before building `ReportForm.svelte` | Portfolio Author | open   |
