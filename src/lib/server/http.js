import { fail, json } from '@sveltejs/kit';

/**
 * @typedef {{ field: string; message: string }} FieldError
 */

/**
 * Build a canonical success response payload (`{"data": ...}`).
 *
 * @template T
 * @param {T} data
 * @returns {{ data: T }}
 */
export function buildSuccessResponse(data) {
	return { data };
}

/**
 * Build a canonical error response payload (`{"error": {"code", "message", "fields"}}`).
 *
 * @param {string} code
 * @param {string} message
 * @param {FieldError[]} [fields]
 * @returns {{ error: { code: string; message: string; fields: FieldError[] } }}
 */
export function buildErrorResponse(code, message, fields = []) {
	return {
		error: {
			code,
			message,
			fields
		}
	};
}

/**
 * Create a JSON Response using the canonical success envelope.
 *
 * @template T
 * @param {T} data
 * @param {number} [status=200]
 */
export function jsonSuccess(data, status = 200) {
	return json(buildSuccessResponse(data), { status });
}

/**
 * Create a JSON Response using the canonical error envelope.
 *
 * @param {number} status
 * @param {string} code
 * @param {string} message
 * @param {FieldError[]} [fields]
 */
export function jsonError(status, code, message, fields = []) {
	return json(buildErrorResponse(code, message, fields), { status });
}

/**
 * Create a SvelteKit Form Action failure using the canonical error envelope.
 *
 * @param {number} status
 * @param {string} code
 * @param {string} message
 * @param {FieldError[]} [fields]
 */
export function actionError(status, code, message, fields = []) {
	return fail(status, buildErrorResponse(code, message, fields));
}
