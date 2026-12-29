import { jsonError, jsonSuccess } from '#lib/server/http.js';
import { deleteReport, getReportById, updateReportStatus } from '#lib/server/reports.js';
import { parsePositiveIntId } from '#lib/validation/reports.js';

/** @type {import('./$types').RequestHandler} */
export const GET = async ({ params, locals: { supabase } }) => {
	const result = await getReportById({ supabase, rawId: params.id });

	if (!result.ok) {
		return jsonError(result.status, result.code, result.message, result.fields);
	}

	return jsonSuccess(result.data, 200);
};

/** @type {import('./$types').RequestHandler} */
export const PATCH = async ({ params, request, locals: { supabase, safeGetSession } }) => {
	const id = parsePositiveIntId(params.id);
	if (id === null) {
		return jsonError(400, 'VALIDATION_ERROR', 'Report ID must be a positive integer.', [
			{ field: 'id', message: 'Report ID must be a positive integer.' }
		]);
	}

	const { user } = await safeGetSession();
	if (!user) {
		return jsonError(
			401,
			'UNAUTHORIZED',
			'Authentication is required to update report status.',
			[]
		);
	}

	/** @type {unknown} */
	let body;
	try {
		body = await request.json();
	} catch {
		return jsonError(400, 'VALIDATION_ERROR', 'Malformed JSON request body.', []);
	}

	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		return jsonError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.', []);
	}

	const payload = /** @type {Record<string, unknown>} */ (body);
	const result = await updateReportStatus({
		supabase,
		user,
		rawId: id,
		status: payload.status
	});

	if (!result.ok) {
		return jsonError(result.status, result.code, result.message, result.fields);
	}

	return jsonSuccess(result.data, 200);
};

/** @type {import('./$types').RequestHandler} */
export const DELETE = async ({ params, locals: { supabase, safeGetSession } }) => {
	const id = parsePositiveIntId(params.id);
	if (id === null) {
		return jsonError(400, 'VALIDATION_ERROR', 'Report ID must be a positive integer.', [
			{ field: 'id', message: 'Report ID must be a positive integer.' }
		]);
	}

	const { user } = await safeGetSession();
	if (!user) {
		return jsonError(401, 'UNAUTHORIZED', 'Authentication is required to delete a report.', []);
	}

	const result = await deleteReport({
		supabase,
		user,
		rawId: id
	});

	if (!result.ok) {
		return jsonError(result.status, result.code, result.message, result.fields);
	}

	return jsonSuccess(result.data, 200);
};
