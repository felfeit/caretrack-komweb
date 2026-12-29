import { fail, redirect } from '@sveltejs/kit';
import { buildErrorResponse } from '#lib/server/http.js';
import { validateRegister } from '#lib/validation/auth.js';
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

		const validation = validateRegister({
			email: rawEmail,
			password: rawPassword
		});

		if (!validation.valid) {
			return fail(400, {
				...buildErrorResponse('VALIDATION_ERROR', validation.message, validation.fields),
				email: preservedEmail
			});
		}

		const { data, error } = await supabase.auth.signUp({
			email: validation.data.email,
			password: validation.data.password
		});

		if (error) {
			const lowerMessage = error.message.toLowerCase();

			if (lowerMessage.includes('already registered') || lowerMessage.includes('already exists')) {
				return fail(400, {
					...buildErrorResponse('EMAIL_TAKEN', 'An account with this email is already registered.'),
					email: validation.data.email
				});
			}

			if (lowerMessage.includes('rate limit') || lowerMessage.includes('too many')) {
				return fail(429, {
					...buildErrorResponse(
						'RATE_LIMITED',
						'Too many registration attempts. Please try again later.'
					),
					email: validation.data.email
				});
			}

			return fail(400, {
				...buildErrorResponse(
					'AUTH_ERROR',
					'Unable to create account. Please verify your email and password and try again.'
				),
				email: validation.data.email
			});
		}

		if (data.session) {
			redirect(303, next);
		}

		return {
			success: true,
			message: 'Account created. Check your email to confirm your account before signing in.',
			email: validation.data.email
		};
	}
};
