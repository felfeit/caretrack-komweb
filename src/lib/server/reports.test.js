import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildReportPhotoPath,
	createReport,
	deleteReport,
	listReports,
	REPORT_PHOTOS_BUCKET,
	updateReportStatus
} from './reports.js';

/**
 * Create a minimal Supabase client stub for testing CRUD, RBAC, upload, and rollback paths.
 *
 * @param {{
 *   role?: 'reporter' | 'operator';
 *   uploadError?: Error | null;
 *   insertData?: Record<string, unknown> | null;
 *   insertError?: Error | null;
 *   existingReport?: Record<string, unknown> | null;
 *   updatedReport?: Record<string, unknown> | null;
 *   listData?: Array<Record<string, unknown>>;
 *   publicUrl?: string;
 * }} [options]
 */
function createMockSupabase(options = {}) {
	/** @type {Array<{ bucket: string; path: string; contentType?: string }>} */
	const uploads = [];
	/** @type {Array<{ bucket: string; paths: string[] }>} */
	const removals = [];
	/** @type {Array<Record<string, unknown>>} */
	const inserts = [];
	/** @type {Array<Record<string, unknown>>} */
	const updates = [];
	/** @type {Array<number>} */
	const deletes = [];

	const client = {
		storage: {
			/** @param {string} bucket */
			from(bucket) {
				return {
					/**
					 * @param {string} path
					 * @param {unknown} _file
					 * @param {{ contentType?: string }} [uploadOptions]
					 */
					async upload(path, _file, uploadOptions) {
						uploads.push({ bucket, path, contentType: uploadOptions?.contentType });
						return {
							data: options.uploadError ? null : { path },
							error: options.uploadError ?? null
						};
					},
					/** @param {string} path */
					getPublicUrl(path) {
						return {
							data: {
								publicUrl:
									options.publicUrl ??
									`https://example.supabase.co/storage/v1/object/public/${bucket}/${path}`
							}
						};
					},
					/** @param {string[]} paths */
					async remove(paths) {
						removals.push({ bucket, paths });
						return { data: [], error: null };
					}
				};
			}
		},
		/** @param {string} table */
		from(table) {
			if (table === 'profiles') {
				return {
					select() {
						return {
							eq() {
								return {
									async maybeSingle() {
										return { data: { role: options.role ?? 'reporter' }, error: null };
									}
								};
							}
						};
					}
				};
			}

			return {
				select() {
					return {
						order() {
							return {
								limit() {
									const rows = options.listData ?? [];
									return {
										/** @param {string} _col @param {string} val */
										eq(_col, val) {
											return Promise.resolve({
												data: rows.filter((row) => row.status === val),
												error: null
											});
										},
										/** @param {(value: { data: Array<Record<string, unknown>>; error: null }) => void} resolve */
										then(resolve) {
											resolve({ data: rows, error: null });
										}
									};
								}
							};
						},
						eq() {
							return {
								async maybeSingle() {
									return { data: options.existingReport ?? null, error: null };
								}
							};
						}
					};
				},
				/** @param {Record<string, unknown>} payload */
				insert(payload) {
					inserts.push(payload);
					return {
						select() {
							return {
								async single() {
									if (options.insertError) {
										return { data: null, error: options.insertError };
									}
									return {
										data: options.insertData ?? {
											id: 1,
											...payload,
											created_at: '2026-12-27T00:00:00Z',
											updated_at: '2026-12-27T00:00:00Z'
										},
										error: null
									};
								}
							};
						}
					};
				},
				/** @param {Record<string, unknown>} payload */
				update(payload) {
					updates.push(payload);
					return {
						eq() {
							return {
								select() {
									return {
										async maybeSingle() {
											return {
												data: options.updatedReport === undefined ? null : options.updatedReport,
												error: null
											};
										}
									};
								}
							};
						}
					};
				},
				delete() {
					return {
						/** @param {string} _col @param {number} id */
						eq(_col, id) {
							deletes.push(id);
							return {
								select() {
									return {
										async maybeSingle() {
											return { data: { id }, error: null };
										}
									};
								}
							};
						}
					};
				}
			};
		}
	};

	return {
		supabase: /** @type {import('@supabase/supabase-js').SupabaseClient} */ (
			/** @type {unknown} */ (client)
		),
		uploads,
		removals,
		inserts,
		updates,
		deletes
	};
}

describe('buildReportPhotoPath', () => {
	it('builds {userId}/{uuid}.{ext} paths strictly from validated MIME types', () => {
		assert.equal(
			buildReportPhotoPath('user-123', 'image/jpeg', 'abc-uuid'),
			'user-123/abc-uuid.jpg'
		);
		assert.equal(
			buildReportPhotoPath('user-123', 'image/png', 'abc-uuid'),
			'user-123/abc-uuid.png'
		);
		assert.equal(
			buildReportPhotoPath('user-123', 'image/webp', 'abc-uuid'),
			'user-123/abc-uuid.webp'
		);
	});

	it('throws on unsupported MIME types', () => {
		assert.throws(() => buildReportPhotoPath('user-123', 'application/pdf', 'abc-uuid'));
	});
});

describe('createReport', () => {
	it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
		const { supabase, uploads, inserts } = createMockSupabase();
		const result = await createReport({
			supabase,
			user: null,
			title: 'Broken chair',
			location: 'Library'
		});

		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 401);
			assert.equal(result.code, 'UNAUTHORIZED');
		}
		assert.equal(uploads.length, 0);
		assert.equal(inserts.length, 0);
	});

	it('rejects invalid text or photo inputs with 400 before touching Storage or DB', async () => {
		const { supabase, uploads, inserts } = createMockSupabase();
		const result = await createReport({
			supabase,
			user: { id: 'user-1' },
			title: '   ',
			location: 'Library',
			photo: { name: 'doc.pdf', size: 1000, type: 'application/pdf' }
		});

		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 400);
			assert.equal(result.code, 'VALIDATION_ERROR');
			assert.deepEqual(
				result.fields.map((item) => item.field),
				['title', 'photo']
			);
		}
		assert.equal(uploads.length, 0);
		assert.equal(inserts.length, 0);
	});

	it('inserts text-only report with trimmed values, server user_id, and open status', async () => {
		const { supabase, uploads, inserts } = createMockSupabase();
		const result = await createReport({
			supabase,
			user: { id: 'server-user-42' },
			title: '  Leaking faucet  ',
			location: '  Science Hall  '
		});

		assert.equal(result.ok, true);
		assert.equal(uploads.length, 0);
		assert.equal(inserts.length, 1);
		assert.deepEqual(inserts[0], {
			user_id: 'server-user-42',
			title: 'Leaking faucet',
			location: 'Science Hall',
			status: 'open',
			photo_url: null,
			photo_path: null
		});
	});

	it('uploads valid photo to report-photos/{user_id}/{uuid}.{ext} and persists photo_url and photo_path', async () => {
		const { supabase, uploads, removals, inserts } = createMockSupabase();
		const photo = { name: 'broken.png', size: 1024, type: 'image/png' };

		const result = await createReport({
			supabase,
			user: { id: 'user-77' },
			title: 'Cracked window',
			location: 'Building A',
			photo,
			randomUUID: () => 'fixed-uuid-1'
		});

		assert.equal(result.ok, true);
		assert.equal(uploads.length, 1);
		assert.deepEqual(uploads[0], {
			bucket: REPORT_PHOTOS_BUCKET,
			path: 'user-77/fixed-uuid-1.png',
			contentType: 'image/png'
		});
		assert.equal(removals.length, 0);
		assert.equal(inserts[0]?.photo_path, 'user-77/fixed-uuid-1.png');
		assert.equal(
			inserts[0]?.photo_url,
			'https://example.supabase.co/storage/v1/object/public/report-photos/user-77/fixed-uuid-1.png'
		);
	});

	it('aborts DB insert when Storage upload fails', async () => {
		const { supabase, uploads, inserts } = createMockSupabase({
			uploadError: new Error('Storage quota exceeded')
		});

		const result = await createReport({
			supabase,
			user: { id: 'user-77' },
			title: 'Cracked window',
			location: 'Building A',
			photo: { name: 'broken.jpg', size: 2048, type: 'image/jpeg' },
			randomUUID: () => 'fixed-uuid-2'
		});

		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 500);
			assert.equal(result.code, 'STORAGE_ERROR');
		}
		assert.equal(uploads.length, 1);
		assert.equal(inserts.length, 0);
	});

	it('rolls back uploaded Storage photo when DB insert fails', async () => {
		const { supabase, uploads, removals, inserts } = createMockSupabase({
			insertError: new Error('RLS violation')
		});

		const result = await createReport({
			supabase,
			user: { id: 'user-99' },
			title: 'Broken AC',
			location: 'Lab 3',
			photo: { name: 'ac.webp', size: 4096, type: 'image/webp' },
			randomUUID: () => 'rollback-uuid'
		});

		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 500);
			assert.equal(result.code, 'DATABASE_ERROR');
		}
		assert.equal(uploads.length, 1);
		assert.equal(inserts.length, 1);
		assert.equal(removals.length, 1);
		assert.deepEqual(removals[0], {
			bucket: REPORT_PHOTOS_BUCKET,
			paths: ['user-99/rollback-uuid.webp']
		});
	});
});

describe('listReports', () => {
	it('rejects invalid status filter with 400 VALIDATION_ERROR', async () => {
		const { supabase } = createMockSupabase();
		const result = await listReports({ supabase, statusFilter: 'invalid' });
		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 400);
			assert.equal(result.code, 'VALIDATION_ERROR');
		}
	});
});

describe('updateReportStatus', () => {
	it('blocks non-operator users with 403 FORBIDDEN', async () => {
		const { supabase, updates } = createMockSupabase({ role: 'reporter' });
		const result = await updateReportStatus({
			supabase,
			user: { id: 'rep-1' },
			rawId: 5,
			status: 'in_progress'
		});

		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 403);
			assert.equal(result.code, 'FORBIDDEN');
		}
		assert.equal(updates.length, 0);
	});

	it('allows operator to update strictly the status column and returns 404 when row is missing', async () => {
		const updatedRow = { id: 5, status: 'in_progress' };
		const { supabase, updates } = createMockSupabase({
			role: 'operator',
			updatedReport: updatedRow
		});

		const okResult = await updateReportStatus({
			supabase,
			user: { id: 'op-1' },
			rawId: 5,
			status: 'in_progress'
		});
		assert.equal(okResult.ok, true);
		assert.deepEqual(updates, [{ status: 'in_progress' }]);

		const missingMock = createMockSupabase({ role: 'operator', updatedReport: null });
		const missingResult = await updateReportStatus({
			supabase: missingMock.supabase,
			user: { id: 'op-1' },
			rawId: 999999,
			status: 'resolved'
		});
		assert.equal(missingResult.ok, false);
		if (!missingResult.ok) {
			assert.equal(missingResult.status, 404);
			assert.equal(missingResult.code, 'NOT_FOUND');
		}
	});
});

describe('deleteReport', () => {
	it('blocks non-owner reporter with 403 FORBIDDEN', async () => {
		const { supabase, deletes, removals } = createMockSupabase({
			role: 'reporter',
			existingReport: { id: 7, user_id: 'other-user', photo_path: 'other-user/img.png' }
		});

		const result = await deleteReport({ supabase, user: { id: 'rep-1' }, rawId: 7 });
		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 403);
			assert.equal(result.code, 'FORBIDDEN');
		}
		assert.equal(deletes.length, 0);
		assert.equal(removals.length, 0);
	});

	it('deletes report and removes linked Storage photo for owner or operator', async () => {
		const { supabase, deletes, removals } = createMockSupabase({
			role: 'reporter',
			existingReport: { id: 8, user_id: 'owner-1', photo_path: 'owner-1/img.webp' }
		});

		const result = await deleteReport({ supabase, user: { id: 'owner-1' }, rawId: 8 });
		assert.equal(result.ok, true);
		assert.deepEqual(deletes, [8]);
		assert.deepEqual(removals, [{ bucket: REPORT_PHOTOS_BUCKET, paths: ['owner-1/img.webp'] }]);
	});
});
