import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PASSWORD_LENGTH, validateLogin, validateRegister } from './auth.js';

describe('validateRegister', () => {
	it('accepts valid email and password, normalizing email and ignoring any extra role property', () => {
		const input = /** @type {Record<string, unknown>} */ ({
			email: '  Student@Campus.EDU  ',
			password: 'secret-password',
			role: 'operator'
		});
		const result = validateRegister(input);

		assert.equal(result.valid, true);
		if (result.valid) {
			assert.deepEqual(result.data, {
				email: 'student@campus.edu',
				password: 'secret-password'
			});
			assert.equal('role' in result.data, false);
		}
	});

	it('rejects invalid email and passwords shorter than minimum length', () => {
		const result = validateRegister({
			email: 'not-an-email',
			password: 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
		});

		assert.equal(result.valid, false);
		if (!result.valid) {
			assert.deepEqual(
				result.fields.map((item) => item.field),
				['email', 'password']
			);
		}
	});

	it('rejects missing or non-string inputs', () => {
		const result = validateRegister({ email: null, password: 123456 });
		assert.equal(result.valid, false);
		if (!result.valid) {
			assert.deepEqual(
				result.fields.map((item) => item.field),
				['email', 'password']
			);
		}
	});
});

describe('validateLogin', () => {
	it('accepts valid email and non-empty password', () => {
		const result = validateLogin({ email: '  User@Campus.Edu ', password: 'x' });
		assert.equal(result.valid, true);
		if (result.valid) {
			assert.deepEqual(result.data, { email: 'user@campus.edu', password: 'x' });
		}
	});

	it('rejects empty email or empty password', () => {
		const result = validateLogin({ email: '   ', password: '' });
		assert.equal(result.valid, false);
		if (!result.valid) {
			assert.deepEqual(
				result.fields.map((item) => item.field),
				['email', 'password']
			);
		}
	});
});
