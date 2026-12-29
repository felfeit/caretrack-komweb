import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	ALLOWED_PHOTO_MIME_TYPES,
	ALLOWED_STATUSES,
	MAX_LOCATION_LENGTH,
	MAX_PHOTO_SIZE_BYTES,
	MAX_TITLE_LENGTH,
	parsePositiveIntId,
	validateCreate,
	validatePhotoFile,
	validateStatus
} from './reports.js';

describe('validateCreate', () => {
	it('accepts valid title and location and trims whitespace', () => {
		const result = validateCreate({
			title: '  Broken projector in Room 201  ',
			location: '  Engineering Building  '
		});

		assert.equal(result.valid, true);
		if (result.valid) {
			assert.deepEqual(result.data, {
				title: 'Broken projector in Room 201',
				location: 'Engineering Building'
			});
		}
	});

	it('accepts boundary lengths of 1, 80, and 120 after trimming', () => {
		const minResult = validateCreate({ title: ' A ', location: ' B ' });
		assert.equal(minResult.valid, true);
		if (minResult.valid) {
			assert.deepEqual(minResult.data, { title: 'A', location: 'B' });
		}

		const maxTitle = 'x'.repeat(MAX_TITLE_LENGTH);
		const maxLocation = 'y'.repeat(MAX_LOCATION_LENGTH);
		const maxResult = validateCreate({
			title: `  ${maxTitle}  `,
			location: `  ${maxLocation}  `
		});
		assert.equal(maxResult.valid, true);
		if (maxResult.valid) {
			assert.equal(maxResult.data.title.length, 120);
			assert.equal(maxResult.data.location.length, 80);
		}
	});

	it('rejects empty, whitespace-only, non-string, and over-length values', () => {
		const emptyResult = validateCreate({ title: '   ', location: '' });
		assert.equal(emptyResult.valid, false);
		if (!emptyResult.valid) {
			assert.deepEqual(
				emptyResult.fields.map((item) => item.field),
				['title', 'location']
			);
		}

		const nonStringResult = validateCreate({ title: 123, location: null });
		assert.equal(nonStringResult.valid, false);
		if (!nonStringResult.valid) {
			assert.deepEqual(
				nonStringResult.fields.map((item) => item.field),
				['title', 'location']
			);
		}

		const overLengthResult = validateCreate({
			title: 'a'.repeat(MAX_TITLE_LENGTH + 1),
			location: 'b'.repeat(MAX_LOCATION_LENGTH + 1)
		});
		assert.equal(overLengthResult.valid, false);
		if (!overLengthResult.valid) {
			assert.deepEqual(
				overLengthResult.fields.map((item) => item.field),
				['title', 'location']
			);
		}

		const nullInputResult = validateCreate(null);
		assert.equal(nullInputResult.valid, false);
	});
});

describe('validateStatus', () => {
	it('accepts all canonical status values', () => {
		for (const status of ALLOWED_STATUSES) {
			const result = validateStatus(status);
			assert.equal(result.valid, true);
			if (result.valid) {
				assert.equal(result.status, status);
			}
		}
	});

	it('rejects invalid, empty, legacy, and non-string status values', () => {
		for (const invalid of ['', 'baru', 'diproses', 'selesai', 'OPEN', 'closed', null, 1]) {
			const result = validateStatus(invalid);
			assert.equal(result.valid, false);
			if (!result.valid) {
				assert.equal(result.fields[0]?.field, 'status');
			}
		}
	});
});

describe('validatePhotoFile', () => {
	it('accepts omitted or empty browser file input as optional', () => {
		assert.deepEqual(validatePhotoFile(null), { valid: true, file: null });
		assert.deepEqual(validatePhotoFile(undefined), { valid: true, file: null });
		assert.deepEqual(validatePhotoFile({ name: '', size: 0, type: 'application/octet-stream' }), {
			valid: true,
			file: null
		});
	});

	it('accepts allowed MIME types up to the exact 5 MB boundary', () => {
		for (const mime of ALLOWED_PHOTO_MIME_TYPES) {
			const file = { name: 'photo.img', size: MAX_PHOTO_SIZE_BYTES, type: mime };
			const result = validatePhotoFile(file);
			assert.equal(result.valid, true);
			if (result.valid) {
				assert.equal(result.file, file);
			}
		}
	});

	it('rejects unsupported MIME types, oversized files, empty named files, and non-file inputs', () => {
		const pdfResult = validatePhotoFile({
			name: 'report.pdf',
			size: 1024,
			type: 'application/pdf'
		});
		assert.equal(pdfResult.valid, false);

		const gifResult = validatePhotoFile({
			name: 'anim.gif',
			size: 1024,
			type: 'image/gif'
		});
		assert.equal(gifResult.valid, false);

		const oversizedResult = validatePhotoFile({
			name: 'large.jpg',
			size: MAX_PHOTO_SIZE_BYTES + 1,
			type: 'image/jpeg'
		});
		assert.equal(oversizedResult.valid, false);

		const emptyNamedResult = validatePhotoFile({
			name: 'empty.png',
			size: 0,
			type: 'image/png'
		});
		assert.equal(emptyNamedResult.valid, false);

		const primitiveResult = validatePhotoFile('not-a-file');
		assert.equal(primitiveResult.valid, false);
	});
});

describe('parsePositiveIntId', () => {
	it('parses strictly positive safe integers', () => {
		assert.equal(parsePositiveIntId(1), 1);
		assert.equal(parsePositiveIntId(42), 42);
		assert.equal(parsePositiveIntId('1'), 1);
		assert.equal(parsePositiveIntId('987654'), 987654);
	});

	it('rejects zero, negative, decimal, trailing-char, padded, empty, and non-safe values', () => {
		const invalidValues = [
			0,
			-1,
			1.5,
			NaN,
			Infinity,
			Number.MAX_SAFE_INTEGER + 1,
			'',
			' ',
			'0',
			'-1',
			'01',
			'+1',
			'1abc',
			'1.5',
			' 1 ',
			'999999999999999999999',
			null,
			undefined,
			{}
		];

		for (const value of invalidValues) {
			assert.equal(parsePositiveIntId(value), null, `Expected null for ${String(value)}`);
		}
	});
});
