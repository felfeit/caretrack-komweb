import { jsonError, jsonSuccess } from '#lib/server/http.js';
import { createReport, listReports } from '#lib/server/reports.js';

/** @type {import('./$types').RequestHandler} */
export const GET = async ({ url, locals: { supabase } }) => {
	const statusFilter = url.searchParams.get('status');
	const result = await listReports({ supabase, statusFilter });

	if (!result.ok) {
		return jsonError(result.status, result.code, result.message, result.fields);
	}

	return jsonSuccess(result.data, 200);
};

/** @type {import('./$types').RequestHandler} */
export const POST = async ({ request, locals: { supabase, safeGetSession } }) => {
	const { user } = await safeGetSession();

	if (!user) {
		return jsonError(401, 'UNAUTHORIZED', 'Authentication is required to submit a report.', []);
	}

	const contentType = (request.headers.get('content-type') ?? '').toLowerCase();

	/** @type {unknown} */
	let title;
	/** @type {unknown} */
	let location;
	/** @type {unknown} */
	let photo;

	if (contentType.includes('multipart/form-data')) {
		try {
			const formData = await request.formData();
			title = formData.get('title');
			location = formData.get('location');
			photo = formData.get('photo');
		} catch {
			return jsonError(400, 'VALIDATION_ERROR', 'Malformed multipart form data.', []);
		}
	} else {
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
		title = payload.title;
		location = payload.location;
		photo = payload.photo ?? null;
	}

	const result = await createReport({
		supabase,
		user,
		title,
		location,
		photo
	});

	if (!result.ok) {
		return jsonError(result.status, result.code, result.message, result.fields);
	}

	return jsonSuccess(result.data, 201);
};
