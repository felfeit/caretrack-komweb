/** @type {readonly ['open', 'in_progress', 'resolved']} */
export const ALLOWED_STATUSES = Object.freeze(['open', 'in_progress', 'resolved']);

/** @type {readonly ['image/jpeg', 'image/png', 'image/webp']} */
export const ALLOWED_PHOTO_MIME_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

export const MAX_TITLE_LENGTH = 120;
export const MAX_LOCATION_LENGTH = 80;
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;

/**
 * @typedef {{ field: string; message: string }} FieldError
 * @typedef {'open' | 'in_progress' | 'resolved'} ReportStatus
 */

/**
 * Validate and normalize payload fields for creating a facility damage report.
 *
 * @param {{ title?: unknown; location?: unknown } | null | undefined} input
 * @returns {{ valid: true; data: { title: string; location: string } } | { valid: false; message: string; fields: FieldError[] }}
 */
export function validateCreate(input) {
	/** @type {FieldError[]} */
	const fields = [];
	const payload = input && typeof input === 'object' ? input : {};
	const rawTitle = payload.title;
	const rawLocation = payload.location;

	let title = '';
	if (typeof rawTitle !== 'string') {
		fields.push({ field: 'title', message: 'Title must be a string.' });
	} else {
		title = rawTitle.trim();
		if (title.length < 1) {
			fields.push({ field: 'title', message: 'Title is required.' });
		} else if (title.length > MAX_TITLE_LENGTH) {
			fields.push({
				field: 'title',
				message: `Title must be at most ${MAX_TITLE_LENGTH} characters.`
			});
		}
	}

	let location = '';
	if (typeof rawLocation !== 'string') {
		fields.push({ field: 'location', message: 'Location must be a string.' });
	} else {
		location = rawLocation.trim();
		if (location.length < 1) {
			fields.push({ field: 'location', message: 'Location is required.' });
		} else if (location.length > MAX_LOCATION_LENGTH) {
			fields.push({
				field: 'location',
				message: `Location must be at most ${MAX_LOCATION_LENGTH} characters.`
			});
		}
	}

	if (fields.length > 0) {
		return {
			valid: false,
			message: 'Validation failed for report input.',
			fields
		};
	}

	return {
		valid: true,
		data: { title, location }
	};
}

/**
 * Validate a report status value against the canonical enum.
 *
 * @param {unknown} status
 * @returns {{ valid: true; status: ReportStatus } | { valid: false; message: string; fields: FieldError[] }}
 */
export function validateStatus(status) {
	if (
		typeof status === 'string' &&
		/** @type {readonly string[]} */ (ALLOWED_STATUSES).includes(status)
	) {
		return {
			valid: true,
			status: /** @type {ReportStatus} */ (status)
		};
	}

	const message = `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`;
	return {
		valid: false,
		message,
		fields: [{ field: 'status', message }]
	};
}

/**
 * Validate an optional uploaded photo file for Supabase Storage (`report-photos`).
 *
 * @param {unknown} file
 * @returns {{ valid: true; file: File | null } | { valid: false; message: string; fields: FieldError[] }}
 */
export function validatePhotoFile(file) {
	if (file === null || file === undefined) {
		return { valid: true, file: null };
	}

	if (typeof file !== 'object') {
		const message = 'Photo must be a valid image file.';
		return {
			valid: false,
			message,
			fields: [{ field: 'photo', message }]
		};
	}

	const candidate = /** @type {{ size?: unknown; type?: unknown; name?: unknown }} */ (file);
	if (typeof candidate.size !== 'number' || typeof candidate.type !== 'string') {
		const message = 'Photo must be a valid image file.';
		return {
			valid: false,
			message,
			fields: [{ field: 'photo', message }]
		};
	}

	const hasName = typeof candidate.name === 'string' && candidate.name.trim().length > 0;
	if (candidate.size === 0 && !hasName) {
		return { valid: true, file: null };
	}

	/** @type {FieldError[]} */
	const fields = [];

	if (candidate.size <= 0) {
		fields.push({ field: 'photo', message: 'Photo file must not be empty.' });
	} else if (candidate.size > MAX_PHOTO_SIZE_BYTES) {
		fields.push({
			field: 'photo',
			message: 'Photo size must be 5 MB or less.'
		});
	}

	if (!(/** @type {readonly string[]} */ (ALLOWED_PHOTO_MIME_TYPES).includes(candidate.type))) {
		fields.push({
			field: 'photo',
			message: 'Photo must be a JPEG, PNG, or WebP image.'
		});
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
		file: /** @type {File} */ (file)
	};
}

/**
 * Parse a strictly positive safe integer ID (`> 0`, digits only for strings).
 *
 * @param {unknown} rawId
 * @returns {number | null}
 */
export function parsePositiveIntId(rawId) {
	if (typeof rawId === 'number') {
		return Number.isSafeInteger(rawId) && rawId > 0 ? rawId : null;
	}

	if (typeof rawId !== 'string') {
		return null;
	}

	if (!/^[1-9]\d*$/.test(rawId)) {
		return null;
	}

	const parsed = Number(rawId);
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
