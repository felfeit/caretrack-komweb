/**
 * @typedef {'open' | 'in_progress' | 'resolved'} ReportStatus
 * @typedef {'all' | ReportStatus} StatusFilterValue
 * @typedef {{
 *   id: number;
 *   user_id: string;
 *   title: string;
 *   location: string;
 *   status: ReportStatus;
 *   photo_url: string | null;
 *   photo_path: string | null;
 *   created_at: string;
 *   updated_at: string;
 * }} ReportRow
 * @typedef {{
 *   eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string;
 *   new?: Record<string, unknown> | null;
 *   old?: Record<string, unknown> | null;
 * }} RealtimeReportPayload
 */

/** @type {Readonly<Record<ReportStatus, { nextStatus: ReportStatus; label: string } | null>>} */
export const STATUS_PROGRESSION = Object.freeze({
	open: { nextStatus: 'in_progress', label: 'Start Progress' },
	in_progress: { nextStatus: 'resolved', label: 'Mark Resolved' },
	resolved: null
});

/**
 * Check whether a report row matches the active status filter.
 *
 * @param {{ status?: unknown } | null | undefined} report
 * @param {StatusFilterValue} activeFilter
 * @returns {boolean}
 */
export function matchesStatusFilter(report, activeFilter) {
	if (!report) return false;
	if (activeFilter === 'all') return true;
	return report.status === activeFilter;
}

/**
 * Sort reports newest-first by `created_at` descending, breaking ties by `id` descending.
 *
 * @param {ReportRow[]} reports
 * @returns {ReportRow[]}
 */
export function sortReportsNewestFirst(reports) {
	return [...reports].sort((a, b) => {
		const timeDiff = Date.parse(b.created_at) - Date.parse(a.created_at);
		if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
			return timeDiff;
		}
		return b.id - a.id;
	});
}

/**
 * Reconcile a Supabase Realtime `postgres_changes` payload against the current client report list
 * while respecting the active status filter and preventing duplicate IDs.
 *
 * @param {ReportRow[]} currentReports
 * @param {RealtimeReportPayload} payload
 * @param {StatusFilterValue} activeFilter
 * @returns {ReportRow[]}
 */
export function reconcileReportEvent(currentReports, payload, activeFilter) {
	if (!payload || typeof payload !== 'object') {
		return currentReports;
	}

	if (payload.eventType === 'INSERT') {
		const incoming = /** @type {ReportRow | null | undefined} */ (payload.new);
		if (!incoming || typeof incoming.id !== 'number') {
			return currentReports;
		}

		const withoutDuplicate = currentReports.filter((item) => item.id !== incoming.id);
		if (!matchesStatusFilter(incoming, activeFilter)) {
			return withoutDuplicate;
		}

		return sortReportsNewestFirst([incoming, ...withoutDuplicate]);
	}

	if (payload.eventType === 'UPDATE') {
		const updated = /** @type {ReportRow | null | undefined} */ (payload.new);
		if (!updated || typeof updated.id !== 'number') {
			return currentReports;
		}

		const matches = matchesStatusFilter(updated, activeFilter);
		const exists = currentReports.some((item) => item.id === updated.id);

		if (!matches) {
			return exists ? currentReports.filter((item) => item.id !== updated.id) : currentReports;
		}

		if (exists) {
			return sortReportsNewestFirst(
				currentReports.map((item) => (item.id === updated.id ? updated : item))
			);
		}

		return sortReportsNewestFirst([updated, ...currentReports]);
	}

	if (payload.eventType === 'DELETE') {
		const deletedId = payload.old?.id;
		if (typeof deletedId !== 'number') {
			return currentReports;
		}

		return currentReports.filter((item) => item.id !== deletedId);
	}

	return currentReports;
}

/**
 * @typedef {{ total: number; open: number; in_progress: number; resolved: number }} ReportCounts
 */

/**
 * Check whether an unknown value is a valid canonical report status.
 *
 * @param {unknown} value
 * @returns {value is ReportStatus}
 */
function isReportStatus(value) {
	return value === 'open' || value === 'in_progress' || value === 'resolved';
}

/**
 * Reconcile global KPI status counts and the ID-to-status map on Realtime `INSERT`,
 * `UPDATE`, and `DELETE` events with deduplication so counts never double-count or go negative.
 *
 * @param {ReportCounts} currentCounts
 * @param {Record<number, ReportStatus>} currentStatusById
 * @param {RealtimeReportPayload} payload
 * @returns {{ counts: ReportCounts; statusById: Record<number, ReportStatus> }}
 */
export function reconcileReportCounts(currentCounts, currentStatusById, payload) {
	if (!payload || typeof payload !== 'object') {
		return { counts: currentCounts, statusById: currentStatusById };
	}

	if (payload.eventType === 'INSERT') {
		const incomingId = payload.new?.id;
		const incomingStatus = payload.new?.status;
		if (typeof incomingId !== 'number' || !isReportStatus(incomingStatus)) {
			return { counts: currentCounts, statusById: currentStatusById };
		}

		// Already accounted for (e.g., optimistic/immediate update on acting tab).
		if (currentStatusById[incomingId] !== undefined) {
			return { counts: currentCounts, statusById: currentStatusById };
		}

		const nextCounts = {
			...currentCounts,
			total: currentCounts.total + 1,
			[incomingStatus]: currentCounts[incomingStatus] + 1
		};
		return {
			counts: nextCounts,
			statusById: { ...currentStatusById, [incomingId]: incomingStatus }
		};
	}

	if (payload.eventType === 'UPDATE') {
		const updatedId = payload.new?.id;
		const nextStatus = payload.new?.status;
		if (typeof updatedId !== 'number' || !isReportStatus(nextStatus)) {
			return { counts: currentCounts, statusById: currentStatusById };
		}

		const knownPrev = currentStatusById[updatedId];
		const prevStatus =
			knownPrev ?? (isReportStatus(payload.old?.status) ? payload.old.status : null);

		if (prevStatus === nextStatus) {
			return { counts: currentCounts, statusById: currentStatusById };
		}

		if (prevStatus) {
			const nextCounts = {
				...currentCounts,
				[prevStatus]: Math.max(0, currentCounts[prevStatus] - 1),
				[nextStatus]: currentCounts[nextStatus] + 1
			};
			return {
				counts: nextCounts,
				statusById: { ...currentStatusById, [updatedId]: nextStatus }
			};
		}

		const nextCounts = {
			...currentCounts,
			total: currentCounts.total + 1,
			[nextStatus]: currentCounts[nextStatus] + 1
		};
		return {
			counts: nextCounts,
			statusById: { ...currentStatusById, [updatedId]: nextStatus }
		};
	}

	if (payload.eventType === 'DELETE') {
		const deletedId = payload.old?.id;
		if (typeof deletedId !== 'number') {
			return { counts: currentCounts, statusById: currentStatusById };
		}

		const prevStatus =
			currentStatusById[deletedId] ??
			(isReportStatus(payload.old?.status) ? payload.old.status : null);

		if (!prevStatus) {
			return { counts: currentCounts, statusById: currentStatusById };
		}

		const nextStatusById = { ...currentStatusById };
		delete nextStatusById[deletedId];

		const nextCounts = {
			...currentCounts,
			total: Math.max(0, currentCounts.total - 1),
			[prevStatus]: Math.max(0, currentCounts[prevStatus] - 1)
		};

		return {
			counts: nextCounts,
			statusById: nextStatusById
		};
	}

	return { counts: currentCounts, statusById: currentStatusById };
}
