import {
	parsePositiveIntId,
	validateCreate,
	validatePhotoFile,
	validateStatus
} from '#lib/validation/reports.js';

export const REPORT_PHOTOS_BUCKET = 'report-photos';
export const DEFAULT_REPORTS_LIMIT = 50;

/** @type {Record<string, string>} */
const MIME_TO_EXTENSION = Object.freeze({
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
});

/**
 * @typedef {{ field: string; message: string }} FieldError
 * @typedef {'open' | 'in_progress' | 'resolved'} ReportStatus
 * @typedef {'reporter' | 'operator'} UserRole
 * @typedef {{
 *   id: number;
 *   user_id: string;
 *   title: string;
 *   location: string;
 *   status: ReportStatus;
 *   photo_url: string | null;
 *   photo_path: string | null;
 *   created_at: string;
 *   updated_at: string;
 * }} ReportRow
 * @typedef {{ ok: false; status: number; code: string; message: string; fields: FieldError[] }} ServiceError
 */

/**
 * Build a deterministic, collision-safe Storage path under `{userId}/{uuid}.{ext}`.
 *
 * @param {string} userId
 * @param {string} mimeType
 * @param {string} [uuid]
 * @returns {string}
 */
export function buildReportPhotoPath(userId, mimeType, uuid = crypto.randomUUID()) {
	const extension = MIME_TO_EXTENSION[mimeType];
	if (!extension) {
		throw new Error(`Unsupported photo MIME type: ${mimeType}`);
	}

	return `${userId}/${uuid}.${extension}`;
}

/**
 * Fetch the canonical role for an authenticated user from `public.profiles`.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} userId
 * @returns {Promise<UserRole>}
 */
export async function getUserRole(supabase, userId) {
	const { data: profile, error } = await supabase
		.from('profiles')
		.select('role')
		.eq('id', userId)
		.maybeSingle();

	if (!error && profile?.role === 'operator') {
		return 'operator';
	}

	return 'reporter';
}

/**
 * List reports ordered by `created_at DESC`, optionally filtered by status.
 *
 * @param {{
 *   supabase: import('@supabase/supabase-js').SupabaseClient | null;
 *   statusFilter?: string | null;
 *   limit?: number;
 * }} params
 * @returns {Promise<{ ok: true; status: 200; data: ReportRow[]; activeFilter: 'all' | ReportStatus } | ServiceError>}
 */
export async function listReports({
	supabase,
	statusFilter = 'all',
	limit = DEFAULT_REPORTS_LIMIT
}) {
	if (!supabase) {
		return {
			ok: false,
			status: 503,
			code: 'SERVICE_UNAVAILABLE',
			message: 'Database service is not configured.',
			fields: []
		};
	}

	/** @type {'all' | ReportStatus} */
	let activeFilter = 'all';

	if (
		statusFilter !== null &&
		statusFilter !== undefined &&
		statusFilter !== '' &&
		statusFilter !== 'all'
	) {
		const validation = validateStatus(statusFilter);
		if (!validation.valid) {
			return {
				ok: false,
				status: 400,
				code: 'VALIDATION_ERROR',
				message: validation.message,
				fields: validation.fields
			};
		}
		activeFilter = validation.status;
	}

	let query = supabase
		.from('reports')
		.select('*')
		.order('created_at', { ascending: false })
		.limit(limit);

	if (activeFilter !== 'all') {
		query = query.eq('status', activeFilter);
	}

	const { data, error } = await query;

	if (error) {
		return {
			ok: false,
			status: 500,
			code: 'DATABASE_ERROR',
			message: 'Failed to load facility damage reports.',
			fields: []
		};
	}

	return {
		ok: true,
		status: 200,
		data: /** @type {ReportRow[]} */ (data ?? []),
		activeFilter
	};
}

/**
 * Compute independent per-status counts and an ID-to-status index across all rows
 * in `public.reports` so KPI cards remain accurate regardless of the active filter.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient | null} supabase
 * @returns {Promise<{
 *   counts: { total: number; open: number; in_progress: number; resolved: number };
 *   statusById: Record<number, ReportStatus>;
 * }>}
 */
export async function getReportCounts(supabase) {
	const counts = { total: 0, open: 0, in_progress: 0, resolved: 0 };
	/** @type {Record<number, ReportStatus>} */
	const statusById = {};

	if (!supabase) {
		return { counts, statusById };
	}

	const { data, error } = await supabase.from('reports').select('id, status');
	if (error || !Array.isArray(data)) {
		return { counts, statusById };
	}

	for (const row of data) {
		const status = /** @type {unknown} */ (row?.status);
		if (
			typeof row?.id === 'number' &&
			(status === 'open' || status === 'in_progress' || status === 'resolved')
		) {
			counts.total += 1;
			counts[status] += 1;
			statusById[row.id] = status;
		}
	}

	return { counts, statusById };
}

/**
 * Fetch a single report by positive integer ID.
 *
 * @param {{
 *   supabase: import('@supabase/supabase-js').SupabaseClient | null;
 *   rawId: unknown;
 * }} params
 * @returns {Promise<{ ok: true; status: 200; data: ReportRow } | ServiceError>}
 */
export async function getReportById({ supabase, rawId }) {
	const id = parsePositiveIntId(rawId);
	if (id === null) {
		return {
			ok: false,
			status: 400,
			code: 'VALIDATION_ERROR',
			message: 'Report ID must be a positive integer.',
			fields: [{ field: 'id', message: 'Report ID must be a positive integer.' }]
		};
	}

	if (!supabase) {
		return {
			ok: false,
			status: 503,
			code: 'SERVICE_UNAVAILABLE',
			message: 'Database service is not configured.',
			fields: []
		};
	}

	const { data, error } = await supabase.from('reports').select('*').eq('id', id).maybeSingle();

	if (error) {
		return {
			ok: false,
			status: 500,
			code: 'DATABASE_ERROR',
			message: 'Failed to load damage report.',
			fields: []
		};
	}

	if (!data) {
		return {
			ok: false,
			status: 404,
			code: 'NOT_FOUND',
			message: 'Report not found.',
			fields: []
		};
	}

	return {
		ok: true,
		status: 200,
		data: /** @type {ReportRow} */ (data)
	};
}

/**
 * Validate input, optionally upload photo evidence, insert a new `open` report,
 * and roll back the uploaded Storage object if the database insert fails.
 *
 * @param {{
 *   supabase: import('@supabase/supabase-js').SupabaseClient | null;
 *   user: { id: string } | null;
 *   title: unknown;
 *   location: unknown;
 *   photo?: unknown;
 *   randomUUID?: () => string;
 * }} params
 * @returns {Promise<{ ok: true; status: 201; data: ReportRow } | ServiceError>}
 */
export async function createReport({
	supabase,
	user,
	title,
	location,
	photo = null,
	randomUUID = () => crypto.randomUUID()
}) {
	if (!user?.id) {
		return {
			ok: false,
			status: 401,
			code: 'UNAUTHORIZED',
			message: 'Authentication is required to submit a report.',
			fields: []
		};
	}

	if (!supabase) {
		return {
			ok: false,
			status: 503,
			code: 'SERVICE_UNAVAILABLE',
			message: 'Database service is not configured.',
			fields: []
		};
	}

	const textResult = validateCreate({ title, location });
	const photoResult = validatePhotoFile(photo);

	/** @type {FieldError[]} */
	const fields = [];
	if (!textResult.valid) {
		fields.push(...textResult.fields);
	}
	if (!photoResult.valid) {
		fields.push(...photoResult.fields);
	}

	if (fields.length > 0 || !textResult.valid || !photoResult.valid) {
		return {
			ok: false,
			status: 400,
			code: 'VALIDATION_ERROR',
			message: fields[0]?.message ?? 'Validation failed for report input.',
			fields
		};
	}

	/** @type {string | null} */
	let photoPath = null;
	/** @type {string | null} */
	let photoUrl = null;

	if (photoResult.file) {
		photoPath = buildReportPhotoPath(user.id, photoResult.file.type, randomUUID());

		const { error: uploadError } = await supabase.storage
			.from(REPORT_PHOTOS_BUCKET)
			.upload(photoPath, photoResult.file, {
				contentType: photoResult.file.type,
				upsert: false
			});

		if (uploadError) {
			return {
				ok: false,
				status: 500,
				code: 'STORAGE_ERROR',
				message: 'Failed to upload photo evidence. Please try again.',
				fields: []
			};
		}

		const { data: publicUrlData } = supabase.storage
			.from(REPORT_PHOTOS_BUCKET)
			.getPublicUrl(photoPath);

		photoUrl = publicUrlData?.publicUrl ?? null;
	}

	const { data: createdRow, error: insertError } = await supabase
		.from('reports')
		.insert({
			user_id: user.id,
			title: textResult.data.title,
			location: textResult.data.location,
			status: 'open',
			photo_url: photoUrl,
			photo_path: photoPath
		})
		.select()
		.single();

	if (insertError || !createdRow) {
		if (photoPath) {
			try {
				await supabase.storage.from(REPORT_PHOTOS_BUCKET).remove([photoPath]);
			} catch {
				// Best-effort cleanup so failed DB inserts still return a clean error response.
			}
		}

		return {
			ok: false,
			status: 500,
			code: 'DATABASE_ERROR',
			message: 'Failed to save damage report. Please try again.',
			fields: []
		};
	}

	return {
		ok: true,
		status: 201,
		data: /** @type {ReportRow} */ (createdRow)
	};
}

/**
 * Update ONLY the `status` column of a report (strictly restricted to `operator` accounts).
 *
 * @param {{
 *   supabase: import('@supabase/supabase-js').SupabaseClient | null;
 *   user: { id: string } | null;
 *   rawId: unknown;
 *   status: unknown;
 * }} params
 * @returns {Promise<{ ok: true; status: 200; data: ReportRow } | ServiceError>}
 */
export async function updateReportStatus({ supabase, user, rawId, status }) {
	const id = parsePositiveIntId(rawId);
	if (id === null) {
		return {
			ok: false,
			status: 400,
			code: 'VALIDATION_ERROR',
			message: 'Report ID must be a positive integer.',
			fields: [{ field: 'id', message: 'Report ID must be a positive integer.' }]
		};
	}

	if (!user?.id) {
		return {
			ok: false,
			status: 401,
			code: 'UNAUTHORIZED',
			message: 'Authentication is required to update report status.',
			fields: []
		};
	}

	if (!supabase) {
		return {
			ok: false,
			status: 503,
			code: 'SERVICE_UNAVAILABLE',
			message: 'Database service is not configured.',
			fields: []
		};
	}

	const role = await getUserRole(supabase, user.id);
	if (role !== 'operator') {
		return {
			ok: false,
			status: 403,
			code: 'FORBIDDEN',
			message: 'Only facility operators can update report status.',
			fields: []
		};
	}

	const statusValidation = validateStatus(status);
	if (!statusValidation.valid) {
		return {
			ok: false,
			status: 400,
			code: 'VALIDATION_ERROR',
			message: statusValidation.message,
			fields: statusValidation.fields
		};
	}

	const { data: updatedRow, error } = await supabase
		.from('reports')
		.update({ status: statusValidation.status })
		.eq('id', id)
		.select()
		.maybeSingle();

	if (error) {
		return {
			ok: false,
			status: 500,
			code: 'DATABASE_ERROR',
			message: 'Failed to update report status.',
			fields: []
		};
	}

	if (!updatedRow) {
		return {
			ok: false,
			status: 404,
			code: 'NOT_FOUND',
			message: 'Report not found.',
			fields: []
		};
	}

	return {
		ok: true,
		status: 200,
		data: /** @type {ReportRow} */ (updatedRow)
	};
}

/**
 * Delete a report (allowed for `operator` or report owner) and clean up any linked Storage photo.
 *
 * @param {{
 *   supabase: import('@supabase/supabase-js').SupabaseClient | null;
 *   user: { id: string } | null;
 *   rawId: unknown;
 * }} params
 * @returns {Promise<{ ok: true; status: 200; data: { id: number } } | ServiceError>}
 */
export async function deleteReport({ supabase, user, rawId }) {
	const id = parsePositiveIntId(rawId);
	if (id === null) {
		return {
			ok: false,
			status: 400,
			code: 'VALIDATION_ERROR',
			message: 'Report ID must be a positive integer.',
			fields: [{ field: 'id', message: 'Report ID must be a positive integer.' }]
		};
	}

	if (!user?.id) {
		return {
			ok: false,
			status: 401,
			code: 'UNAUTHORIZED',
			message: 'Authentication is required to delete a report.',
			fields: []
		};
	}

	if (!supabase) {
		return {
			ok: false,
			status: 503,
			code: 'SERVICE_UNAVAILABLE',
			message: 'Database service is not configured.',
			fields: []
		};
	}

	const { data: existingRow, error: fetchError } = await supabase
		.from('reports')
		.select('id, user_id, photo_path')
		.eq('id', id)
		.maybeSingle();

	if (fetchError) {
		return {
			ok: false,
			status: 500,
			code: 'DATABASE_ERROR',
			message: 'Failed to load report for deletion.',
			fields: []
		};
	}

	if (!existingRow) {
		return {
			ok: false,
			status: 404,
			code: 'NOT_FOUND',
			message: 'Report not found.',
			fields: []
		};
	}

	const role = await getUserRole(supabase, user.id);
	if (role !== 'operator' && existingRow.user_id !== user.id) {
		return {
			ok: false,
			status: 403,
			code: 'FORBIDDEN',
			message: 'Only the report owner or a facility operator can delete this report.',
			fields: []
		};
	}

	const { data: deletedRow, error: deleteError } = await supabase
		.from('reports')
		.delete()
		.eq('id', id)
		.select('id')
		.maybeSingle();

	if (deleteError) {
		return {
			ok: false,
			status: 500,
			code: 'DATABASE_ERROR',
			message: 'Failed to delete report.',
			fields: []
		};
	}

	if (!deletedRow) {
		return {
			ok: false,
			status: 404,
			code: 'NOT_FOUND',
			message: 'Report not found.',
			fields: []
		};
	}

	if (existingRow.photo_path) {
		try {
			await supabase.storage.from(REPORT_PHOTOS_BUCKET).remove([existingRow.photo_path]);
		} catch {
			// Best-effort Storage cleanup after row deletion.
		}
	}

	return {
		ok: true,
		status: 200,
		data: { id: existingRow.id }
	};
}
