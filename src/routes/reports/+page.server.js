import { fail, redirect } from '@sveltejs/kit';
import { buildErrorResponse, buildSuccessResponse } from '#lib/server/http.js';
import {
	createReport,
	getReportCounts,
	listReports,
	updateReportStatus
} from '#lib/server/reports.js';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ url, locals: { supabase, safeGetSession } }) => {
	const openNewModal = url.searchParams.get('new') === '1';
	if (openNewModal) {
		const { user } = await safeGetSession();
		if (!user) {
			redirect(303, '/auth/login?next=%2Freports%3Fnew%3D1');
		}
	}

	const rawStatus = url.searchParams.get('status') ?? 'all';
	const [result, countResult] = await Promise.all([
		listReports({ supabase, statusFilter: rawStatus }),
		getReportCounts(supabase)
	]);

	if (!result.ok) {
		return {
			reports: /** @type {import('#lib/server/reports.js').ReportRow[]} */ ([]),
			activeFilter: /** @type {'all' | 'open' | 'in_progress' | 'resolved'} */ ('all'),
			loadError: result.message,
			counts: countResult.counts,
			statusById: countResult.statusById,
			openNewModal
		};
	}

	return {
		reports: result.data,
		activeFilter: result.activeFilter,
		loadError: '',
		counts: countResult.counts,
		statusById: countResult.statusById,
		openNewModal
	};
};

/** @type {import('./$types').Actions} */
export const actions = {
	create: async ({ request, locals: { supabase, safeGetSession } }) => {
		const { user } = await safeGetSession();
		const formData = await request.formData();

		const rawTitle = formData.get('title');
		const rawLocation = formData.get('location');
		const photo = formData.get('photo');

		const values = {
			title: typeof rawTitle === 'string' ? rawTitle : '',
			location: typeof rawLocation === 'string' ? rawLocation : ''
		};

		if (!user) {
			return fail(401, {
				action: /** @type {const} */ ('create'),
				...buildErrorResponse('UNAUTHORIZED', 'Please sign in to submit a facility damage report.'),
				values
			});
		}

		const result = await createReport({
			supabase,
			user,
			title: rawTitle,
			location: rawLocation,
			photo
		});

		if (!result.ok) {
			return fail(result.status, {
				action: /** @type {const} */ ('create'),
				...buildErrorResponse(result.code, result.message, result.fields),
				values
			});
		}

		return {
			action: /** @type {const} */ ('create'),
			...buildSuccessResponse(result.data),
			message: 'Facility damage report submitted successfully.'
		};
	},

	updateStatus: async ({ request, locals: { supabase, safeGetSession } }) => {
		const { user } = await safeGetSession();
		const formData = await request.formData();

		const rawId = formData.get('id');
		const status = formData.get('status');

		const result = await updateReportStatus({
			supabase,
			user,
			rawId,
			status
		});

		if (!result.ok) {
			return fail(result.status, {
				action: /** @type {const} */ ('updateStatus'),
				...buildErrorResponse(result.code, result.message, result.fields)
			});
		}

		return {
			action: /** @type {const} */ ('updateStatus'),
			...buildSuccessResponse(result.data),
			message: `Status updated to ${result.data.status}.`
		};
	}
};
