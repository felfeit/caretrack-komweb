# PRD-01: Report Submission and Photo Upload

Status: draft · Last updated: 2026-12-27 Owner: Portfolio Author Source: CARETRACK Portfolio Specification Related: TRD `../trd/01-report-submission.md`

## 1. Overview

Report Submission lets authenticated campus users create new facility damage reports with a title, location, and optional photo evidence. The system validates inputs on the server, uploads the photo to Supabase Storage, and stores the report in PostgreSQL.

## 2. Problem

Text-only damage reports often lack visual context, making it hard for facility operators to assess repair severity or locate the exact issue.

## 3. Goals and non-goals

| Goals                                                                             | Non-goals                                               |
| --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| G1. Validate `judul` and `lokasi` on the server before saving.                    | NG1. Multi-photo galleries or video uploads.            |
| G2. Allow optional photo uploads (JPEG, PNG, WebP up to 5 MB) as damage evidence. | NG2. Server-side image cropping or AI damage detection. |
| G3. Show immediate submission feedback without a full page reload.                | NG3. Editing report text or photo after submission.     |

## 4. Users

| User              | What they do                                                          | What they need                                                    |
| ----------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Campus Reporter   | Enters title, location, and attaches a photo of the damaged facility. | Fast upload feedback, image preview, and clear validation errors. |
| Facility Operator | Views submitted photo evidence on the report card.                    | Clear images that help prioritize repairs.                        |

## 5. Current and expected behavior

Today:

- No SvelteKit submission form or Supabase Storage integration exists yet.

Expected:

- An authenticated user fills in `judul`, `lokasi`, and optionally selects an image file.
- The UI shows a local image preview before submission.
- On submit, SvelteKit Form Actions validate the text and file, upload the image to Supabase Storage, and insert the record into `laporan` with default status `baru`.
- The UI resets the form, shows a success message, and displays the new report without a full page reload.

## 6. User stories

- As a Campus Reporter, I want to attach a photo of a broken facility so that operators understand the damage immediately.
- As a Campus Reporter, I want clear error messages when my text is invalid or my photo is too large so that I can fix it quickly.

## 7. Requirements

### Functional

| ID   | Requirement                                                                                                                         | Priority | Acceptance criteria                                                                                                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| FR-1 | The system must accept `judul` (1–120 chars after trim) and `lokasi` (1–80 chars after trim) via SvelteKit Form Actions.            | Must     | Given valid inputs from an authenticated user, when the form is submitted, then a new row is created in `laporan` with status `baru`. |
| FR-2 | The system must reject empty, whitespace-only, or oversized `judul` and `lokasi` values.                                            | Must     | Given invalid inputs, when the form is submitted, then the server returns HTTP `400` with field-level error messages.                 |
| FR-3 | The system must accept an optional image file (`image/jpeg`, `image/png`, `image/webp`, max 5 MB) and store it in Supabase Storage. | Must     | Given a valid image file, when submitted, then the file is uploaded to `report-photos` and its URL is saved in `laporan.photo_url`.   |
| FR-4 | The system must reject unsupported file types or files larger than 5 MB.                                                            | Must     | Given a PDF or a 6 MB image, when submitted, then the server rejects the upload and returns a clear validation error.                 |

### Non-functional

| ID    | Requirement                                                                              | Priority | How we check it                           |
| ----- | ---------------------------------------------------------------------------------------- | -------- | ----------------------------------------- |
| NFR-1 | Form submission uses progressive enhancement (`use:enhance`) to avoid full page reloads. | Must     | Network tab check during form submission. |
| NFR-2 | Database `CHECK` constraints mirror server-side length rules.                            | Must     | SQL migration review.                     |

## 8. Constraints and assumptions

| \#  | Constraint or assumption                                                                     | Evidence              |
| --- | -------------------------------------------------------------------------------------------- | --------------------- |
| C1  | Follow shared schema and RLS rules in `trd/system.md`.                                       | Architecture decision |
| C2  | Supabase Storage free tier limits total bucket size; 5 MB per image keeps storage usage low. | Platform constraint   |

## 9. Success metrics

| Metric                          | Today     | Target                 | How measured           |
| ------------------------------- | --------- | ---------------------- | ---------------------- |
| Valid report + photo submission | Not built | 100% success           | Manual end-to-end test |
| Invalid input / file rejection  | Not built | 100% blocked on server | Manual negative test   |

## 10. Scope and delivery

In scope:

- SvelteKit Form Action for report creation and photo upload.
- Client-side image preview and validation feedback.

Out of scope:

- Realtime list updates (`PRD-02`) and user login screens (`PRD-03`).

## 11. Decisions

| Decision                                    | Why                                                                           | Alternatives rejected                        |
| ------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------- |
| Upload photos through SvelteKit Form Action | Keeps file validation and database insert atomic from the user's perspective. | Direct unvalidated client upload to Storage. |

## 12. Open questions and assumptions

| \#  | Question or assumption                                               | Who decides      | Status |
| --- | -------------------------------------------------------------------- | ---------------- | ------ |
| Q1  | Should the `report-photos` bucket be public read or use signed URLs? | Portfolio Author | open   |
