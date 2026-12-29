export const MIN_PASSWORD_LENGTH = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @typedef {{ field: string; message: string }} FieldError
 */

/**
 * Validate registration credentials (`email` and `password` only; role is never accepted from client).
 *
 * @param {{ email?: unknown; password?: unknown } | null | undefined} input
 * @returns {{ valid: true; data: { email: string; password: string } } | { valid: false; message: string; fields: FieldError[] }}
 */
export function validateRegister(input) {
	/** @type {FieldError[]} */
	const fields = [];
	const payload = input && typeof input === 'object' ? input : {};

	let email = '';
	if (typeof payload.email !== 'string') {
		fields.push({ field: 'email', message: 'Email is required.' });
	} else {
		email = payload.email.trim().toLowerCase();
		if (email.length === 0) {
			fields.push({ field: 'email', message: 'Email is required.' });
		} else if (!EMAIL_PATTERN.test(email)) {
			fields.push({ field: 'email', message: 'Enter a valid email address.' });
		}
	}

	let password = '';
	if (typeof payload.password !== 'string' || payload.password.length === 0) {
		fields.push({ field: 'password', message: 'Password is required.' });
	} else {
		password = payload.password;
		if (password.length < MIN_PASSWORD_LENGTH) {
			fields.push({
				field: 'password',
				message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
			});
		}
	}

	if (fields.length > 0) {
		return {
			valid: false,
			message: fields[0].message,
			fields
		};
	}

	return {
		valid: true,
		data: { email, password }
	};
}

/**
 * Validate login credentials (`email` and non-empty `password`).
 *
 * @param {{ email?: unknown; password?: unknown } | null | undefined} input
 * @returns {{ valid: true; data: { email: string; password: string } } | { valid: false; message: string; fields: FieldError[] }}
 */
export function validateLogin(input) {
	/** @type {FieldError[]} */
	const fields = [];
	const payload = input && typeof input === 'object' ? input : {};

	let email = '';
	if (typeof payload.email !== 'string') {
		fields.push({ field: 'email', message: 'Email is required.' });
	} else {
		email = payload.email.trim().toLowerCase();
		if (email.length === 0) {
			fields.push({ field: 'email', message: 'Email is required.' });
		} else if (!EMAIL_PATTERN.test(email)) {
			fields.push({ field: 'email', message: 'Enter a valid email address.' });
		}
	}

	let password = '';
	if (typeof payload.password !== 'string' || payload.password.length === 0) {
		fields.push({ field: 'password', message: 'Password is required.' });
	} else {
		password = payload.password;
	}

	if (fields.length > 0) {
		return {
			valid: false,
			message: fields[0].message,
			fields
		};
	}

	return {
		valid: true,
		data: { email, password }
	};
}
