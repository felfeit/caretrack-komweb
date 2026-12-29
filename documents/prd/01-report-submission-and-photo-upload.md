# PRD-01: Report Submission and Photo Upload

Status: built on `development` · Last updated: 2026-12-29
Owner: Portfolio Author
Source: CARETRACK Portfolio Specification
Related: TRD [`../trd/01-report-submission-and-photo-upload.md`](../trd/01-report-submission-and-photo-upload.md)

## 1. Overview

Report Submission lets authenticated campus users create new facility damage reports with a `title`, `location`, and optional photo evidence. The server validates inputs, uploads the photo to Supabase Storage, and stores the report in `public.reports`.

## 2. Problem

Text-only damage reports often lack visual context. Facility operators cannot easily assess repair severity or locate the exact issue without photo evidence.

## 3. Goals and non-goals

| Goals                                                                             | Non-goals                                               |
| --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| G1. Validate `title` and `location` on the server before saving.                  | NG1. Multi-photo galleries or video uploads.            |
| G2. Allow optional photo uploads (JPEG, PNG, WebP up to 5 MB) as damage evidence. | NG2. Server-side image cropping or AI damage detection. |
| G3. Show immediate submission feedback without a full page reload.                | NG3. Editing report text or photo after submission.     |

## 4. Users

| User              | What they do                                                          | What they need                                                    |
| ----------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Campus Reporter   | Enters `title`, `location`, and attaches a photo of the damaged item. | Fast upload feedback, image preview, and clear validation errors. |
| Facility Operator | Views submitted photo evidence on the report card.                    | Clear images that help prioritize repairs.                        |

## 5. Current and expected behavior

Today:

- Implemented on `/reports` (`+ New Report` modal and `/reports?new=1` trigger) backed by `actions.create` in `src/routes/reports/+page.server.js`, `POST /api/reports`, `src/lib/server/reports.js`, `public.reports`, and the `report-photos` Storage bucket.

Expected:

- An authenticated user enters `title`, `location`, and optionally selects an image file.
- The UI shows a local image preview before submission.
- On submit, the server validates text and file inputs, uploads the image to `report-photos` under `{user_id}/{filename}`, and inserts the row into `public.reports` with `status = 'open'`, `photo_url`, and `photo_path`.
- The UI resets the form, shows a success message, and displays the new report without a full page reload.

## 6. User stories

- As a Campus Reporter, I want to attach a photo of a broken facility so that operators understand the damage immediately.
- As a Campus Reporter, I want clear error messages when my text is invalid or my photo is too large so that I can fix it quickly.

## 7. Requirements

### Functional

| ID   | Requirement                                                                                                                                       | Priority | Acceptance criteria                                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-1 | The system must accept `title` (1-120 chars after trim) and `location` (1-80 chars after trim) via SvelteKit Form Actions or `POST /api/reports`. | Must     | Given valid inputs from an authenticated user, when the form is submitted, then a new row is created in `public.reports` with `status = 'open'`. |
| FR-2 | The system must reject empty, whitespace-only, or oversized `title` and `location` values.                                                        | Must     | Given invalid inputs, when the form is submitted, then the server returns HTTP `400` with field-level error messages.                            |
| FR-3 | The system must accept an optional image file (`image/jpeg`, `image/png`, `image/webp`, max 5 MB) and store it in Supabase Storage.               | Must     | Given a valid image file, when submitted, then the file uploads to `report-photos/{user_id}/{filename}` and saves `photo_url` and `photo_path`.  |
| FR-4 | The system must reject unsupported file types or files larger than 5 MB.                                                                          | Must     | Given a PDF or a 6 MB image, when submitted, then the server rejects the upload and returns HTTP `400` with a clear validation error.            |

### Non-functional

| ID    | Requirement                                                                                                   | Priority | How we check it                           |
| ----- | ------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------- |
| NFR-1 | Form submission uses SvelteKit progressive enhancement (`{@attach enhance(...)}`) to avoid full page reloads. | Must     | Network tab check during form submission. |
| NFR-2 | Database `CHECK` constraints mirror server-side length rules.                                                 | Must     | SQL migration review (`001_init.sql`).    |

## 8. Constraints and assumptions

| #   | Constraint or assumption                                                                     | Evidence              |
| --- | -------------------------------------------------------------------------------------------- | --------------------- |
| C1  | Follow shared schema and RLS rules in [`../trd/system.md`](../trd/system.md).                | Architecture decision |
| C2  | Supabase Storage free tier limits total bucket size; 5 MB per image keeps storage usage low. | Platform constraint   |

## 9. Success metrics

| Metric                          | Today                                  | Target                            | How measured           |
| ------------------------------- | -------------------------------------- | --------------------------------- | ---------------------- |
| Valid report + photo submission | Built and unit-tested on `development` | 100% success (proposed)           | Manual end-to-end test |
| Invalid input / file rejection  | Built and unit-tested on `development` | 100% blocked on server (proposed) | Manual negative test   |

## 10. Scope and delivery

In scope:

- SvelteKit Form Action and `/api/reports` handler for report creation and photo upload.
- Client-side image preview and validation feedback.

Out of scope:

- Realtime list updates (`PRD-02`) and user login screens (`PRD-03`).

## 11. Decisions

| Decision                                             | Why                                                                          | Alternatives rejected                        |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------- |
| Upload photos through server-side SvelteKit handlers | Keeps file validation, Storage upload, and database insert atomic for users. | Direct unvalidated client upload to Storage. |

## 12. Open questions and assumptions

| #   | Question or assumption                                               | Who decides      | Status                                       |
| --- | -------------------------------------------------------------------- | ---------------- | -------------------------------------------- |
| Q1  | Should the `report-photos` bucket be public read or use signed URLs? | Portfolio Author | resolved (`public = true` in `001_init.sql`) |
