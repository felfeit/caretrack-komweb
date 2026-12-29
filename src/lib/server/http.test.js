import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildErrorResponse, buildSuccessResponse, jsonError, jsonSuccess } from './http.js';

describe('http response helpers', () => {
	it('builds canonical success and error envelopes', () => {
		assert.deepEqual(buildSuccessResponse({ id: 1 }), { data: { id: 1 } });
		assert.deepEqual(buildErrorResponse('VALIDATION_ERROR', 'Invalid input'), {
			error: {
				code: 'VALIDATION_ERROR',
				message: 'Invalid input',
				fields: []
			}
		});
		assert.deepEqual(
			buildErrorResponse('VALIDATION_ERROR', 'Invalid input', [
				{ field: 'title', message: 'Title is required.' }
			]),
			{
				error: {
					code: 'VALIDATION_ERROR',
					message: 'Invalid input',
					fields: [{ field: 'title', message: 'Title is required.' }]
				}
			}
		);
	});

	it('creates JSON Response instances with expected status codes and payloads', async () => {
		const okRes = jsonSuccess({ ok: true }, 201);
		assert.equal(okRes.status, 201);
		assert.deepEqual(await okRes.json(), { data: { ok: true } });

		const errRes = jsonError(400, 'VALIDATION_ERROR', 'Invalid field', [
			{ field: 'status', message: 'Invalid status' }
		]);
		assert.equal(errRes.status, 400);
		assert.deepEqual(await errRes.json(), {
			error: {
				code: 'VALIDATION_ERROR',
				message: 'Invalid field',
				fields: [{ field: 'status', message: 'Invalid status' }]
			}
		});
	});
});
