import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeNextPath } from './redirect.js';

describe('sanitizeNextPath', () => {
	it('accepts safe internal relative paths with query strings and hashes', () => {
		assert.equal(sanitizeNextPath('/reports'), '/reports');
		assert.equal(sanitizeNextPath('/reports?new=1'), '/reports?new=1');
		assert.equal(sanitizeNextPath('/reports?status=open'), '/reports?status=open');
		assert.equal(sanitizeNextPath('/#how-it-works'), '/#how-it-works');
		assert.equal(sanitizeNextPath('  /reports?new=1  '), '/reports?new=1');
	});

	it('rejects external URLs, protocol-relative URLs, schemes, backslashes, and empty values', () => {
		const unsafeValues = [
			'',
			'   ',
			null,
			undefined,
			123,
			'//evil.com',
			'//evil.com/reports',
			'https://evil.com/reports',
			'http://evil.com',
			'javascript:alert(1)',
			'data:text/html,<h1>hi</h1>',
			'\\reports',
			'/\\evil.com',
			'reports',
			'/reports\r\nSet-Cookie: a=1'
		];

		for (const value of unsafeValues) {
			assert.equal(sanitizeNextPath(value), '/reports', `Expected fallback for ${String(value)}`);
		}
	});

	it('respects custom fallback values', () => {
		assert.equal(sanitizeNextPath('https://evil.com', '/'), '/');
	});
});
