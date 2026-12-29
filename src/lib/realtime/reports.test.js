import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { reconcileReportCounts, reconcileReportEvent } from './reports.js';

/**
 * @param {Partial<import('./reports.js').ReportRow> & { id: number }} overrides
 * @returns {import('./reports.js').ReportRow}
 */
function makeReport(overrides) {
	return {
		user_id: 'user-1',
		title: `Report ${overrides.id}`,
		location: 'Main Hall',
		status: 'open',
		photo_url: null,
		photo_path: null,
		created_at: `2026-12-27T10:0${overrides.id}:00.000Z`,
		updated_at: `2026-12-27T10:0${overrides.id}:00.000Z`,
		...overrides
	};
}

describe('reconcileReportEvent', () => {
	it('prepends matching INSERT and deduplicates existing IDs', () => {
		const existing = [makeReport({ id: 1, status: 'open' })];
		const incoming = makeReport({ id: 2, status: 'open' });

		const afterInsert = reconcileReportEvent(
			existing,
			{ eventType: 'INSERT', new: incoming },
			'all'
		);
		assert.deepEqual(
			afterInsert.map((r) => r.id),
			[2, 1]
		);

		const afterDuplicate = reconcileReportEvent(
			afterInsert,
			{ eventType: 'INSERT', new: incoming },
			'all'
		);
		assert.deepEqual(
			afterDuplicate.map((r) => r.id),
			[2, 1]
		);
	});

	it('ignores INSERT that does not match active status filter', () => {
		const existing = [makeReport({ id: 1, status: 'in_progress' })];
		const incoming = makeReport({ id: 2, status: 'open' });

		const next = reconcileReportEvent(
			existing,
			{ eventType: 'INSERT', new: incoming },
			'in_progress'
		);
		assert.deepEqual(
			next.map((r) => r.id),
			[1]
		);
	});

	it('updates matching item in place, removes item when status leaves filter, and inserts sorted when entering filter', () => {
		const r1 = makeReport({ id: 1, status: 'open', created_at: '2026-12-27T10:01:00.000Z' });
		const r2 = makeReport({ id: 2, status: 'open', created_at: '2026-12-27T10:05:00.000Z' });

		// Update in place while filter is 'all'
		const r1Progress = { ...r1, status: /** @type {const} */ ('in_progress') };
		const allUpdated = reconcileReportEvent(
			[r2, r1],
			{ eventType: 'UPDATE', new: r1Progress },
			'all'
		);
		assert.equal(allUpdated.find((r) => r.id === 1)?.status, 'in_progress');

		// Remove from 'open' view when updated to 'in_progress'
		const removedFromOpen = reconcileReportEvent(
			[r2, r1],
			{ eventType: 'UPDATE', new: r1Progress },
			'open'
		);
		assert.deepEqual(
			removedFromOpen.map((r) => r.id),
			[2]
		);

		// Insert sorted into 'in_progress' view when newly matching
		const r3Progress = makeReport({
			id: 3,
			status: 'in_progress',
			created_at: '2026-12-27T10:03:00.000Z'
		});
		const insertedSorted = reconcileReportEvent(
			[r3Progress],
			{ eventType: 'UPDATE', new: { ...r2, status: 'in_progress' } },
			'in_progress'
		);
		assert.deepEqual(
			insertedSorted.map((r) => r.id),
			[2, 3]
		);
	});

	it('removes matching ID on DELETE', () => {
		const existing = [makeReport({ id: 2 }), makeReport({ id: 1 })];
		const next = reconcileReportEvent(existing, { eventType: 'DELETE', old: { id: 2 } }, 'all');
		assert.deepEqual(
			next.map((r) => r.id),
			[1]
		);
	});
});

describe('reconcileReportCounts', () => {
	it('increments on INSERT and deduplicates repeated INSERT for the same ID', () => {
		const initialCounts = { total: 1, open: 1, in_progress: 0, resolved: 0 };
		/** @type {Record<number, 'open' | 'in_progress' | 'resolved'>} */
		const initialMap = { 1: 'open' };

		const afterInsert = reconcileReportCounts(initialCounts, initialMap, {
			eventType: 'INSERT',
			new: { id: 2, status: 'open' }
		});
		assert.deepEqual(afterInsert.counts, { total: 2, open: 2, in_progress: 0, resolved: 0 });
		assert.equal(afterInsert.statusById[2], 'open');

		const afterDuplicate = reconcileReportCounts(afterInsert.counts, afterInsert.statusById, {
			eventType: 'INSERT',
			new: { id: 2, status: 'open' }
		});
		assert.deepEqual(afterDuplicate.counts, { total: 2, open: 2, in_progress: 0, resolved: 0 });
	});

	it('moves counts cleanly across statuses on UPDATE without double-counting', () => {
		const initialCounts = { total: 2, open: 2, in_progress: 0, resolved: 0 };
		/** @type {Record<number, 'open' | 'in_progress' | 'resolved'>} */
		const initialMap = { 1: 'open', 2: 'open' };

		const afterUpdate = reconcileReportCounts(initialCounts, initialMap, {
			eventType: 'UPDATE',
			new: { id: 1, status: 'in_progress' }
		});
		assert.deepEqual(afterUpdate.counts, { total: 2, open: 1, in_progress: 1, resolved: 0 });

		const afterDuplicateUpdate = reconcileReportCounts(afterUpdate.counts, afterUpdate.statusById, {
			eventType: 'UPDATE',
			new: { id: 1, status: 'in_progress' }
		});
		assert.deepEqual(afterDuplicateUpdate.counts, {
			total: 2,
			open: 1,
			in_progress: 1,
			resolved: 0
		});
	});

	it('decrements safely on DELETE without going negative or double-decrementing', () => {
		const initialCounts = { total: 1, open: 0, in_progress: 1, resolved: 0 };
		/** @type {Record<number, 'open' | 'in_progress' | 'resolved'>} */
		const initialMap = { 5: 'in_progress' };

		const afterDelete = reconcileReportCounts(initialCounts, initialMap, {
			eventType: 'DELETE',
			old: { id: 5 }
		});
		assert.deepEqual(afterDelete.counts, { total: 0, open: 0, in_progress: 0, resolved: 0 });
		assert.equal(afterDelete.statusById[5], undefined);

		const afterDuplicateDelete = reconcileReportCounts(afterDelete.counts, afterDelete.statusById, {
			eventType: 'DELETE',
			old: { id: 5 }
		});
		assert.deepEqual(afterDuplicateDelete.counts, {
			total: 0,
			open: 0,
			in_progress: 0,
			resolved: 0
		});
	});
});
