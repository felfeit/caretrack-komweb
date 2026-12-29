import { fail, redirect } from '@sveltejs/kit';
import { buildErrorResponse } from '#lib/server/http.js';
import { validateLogin } from '#lib/validation/auth.js';
import { sanitizeNextPath } from '#lib/validation/redirect.js';

/** @type {import('./$types').PageServerLoad} */
export const load = async ({ url, locals: { safeGetSession } }) => {
	const next = sanitizeNextPath(url.searchParams.get('next'), '/reports');
	const { user } = await safeGetSession();
	if (user) {
		redirect(303, next);
	}

	return { next };
};

/** @type {import('./$types').Actions} */
export const actions = {
	default: async ({ request, url, locals: { supabase } }) => {
		const formData = await request.formData();
		const rawEmail = formData.get('email');
		const rawPassword = formData.get('password');
		const next = sanitizeNextPath(formData.get('next') ?? url.searchParams.get('next'), '/reports');
		const preservedEmail = typeof rawEmail === 'string' ? rawEmail.trim() : '';

		if (!supabase) {
			return fail(503, {
				...buildErrorResponse(
					'SERVICE_UNAVAILABLE',
					'Authentication service is not configured. Check your environment settings.'
				),
				email: preservedEmail
			});
		}

		const validation = validateLogin({
			email: rawEmail,
			password: rawPassword
		});

		if (!validation.valid) {
			return fail(400, {
				...buildErrorResponse('VALIDATION_ERROR', validation.message, validation.fields),
				email: preservedEmail
			});
		}

		const { error } = await supabase.auth.signInWithPassword({
			email: validation.data.email,
			password: validation.data.password
		});

		if (error) {
			const lowerMessage = error.message.toLowerCase();

			if (lowerMessage.includes('email not confirmed')) {
				return fail(400, {
					...buildErrorResponse(
						'EMAIL_NOT_CONFIRMED',
						'Please confirm your email address before signing in.'
					),
					email: validation.data.email
				});
			}

			return fail(400, {
				...buildErrorResponse('INVALID_CREDENTIALS', 'Invalid email or password.'),
				email: validation.data.email
			});
		}

		redirect(303, next);
	}
};
