/**
 * Sanitize a `?next=` redirect target so only safe, relative internal paths are allowed.
 * Rejects protocol-relative URLs (`//...`), absolute URLs (`http://`, `https://`),
 * `javascript:` schemes, backslashes, and control characters.
 *
 * @param {unknown} rawNext
 * @param {string} [fallback='/reports']
 * @returns {string}
 */
export function sanitizeNextPath(rawNext, fallback = '/reports') {
	if (typeof rawNext !== 'string') {
		return fallback;
	}

	const trimmed = rawNext.trim();
	if (trimmed.length === 0) {
		return fallback;
	}

	if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
		return fallback;
	}

	if (trimmed.includes('\\')) {
		return fallback;
	}

	for (let i = 0; i < trimmed.length; i += 1) {
		const code = trimmed.charCodeAt(i);
		if (code <= 0x1f || code === 0x7f) {
			return fallback;
		}
	}

	try {
		const parsed = new URL(trimmed, 'http://caretrack.local');
		if (parsed.origin !== 'http://caretrack.local') {
			return fallback;
		}
		if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
			return fallback;
		}
		return `${parsed.pathname}${parsed.search}${parsed.hash}`;
	} catch {
		return fallback;
	}
}
