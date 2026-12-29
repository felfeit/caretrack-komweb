<script>
	import HeroIcon from '#lib/components/HeroIcon.svelte';
	import { STATUS_PROGRESSION } from '#lib/realtime/reports.js';

	/**
	 * @type {{
	 *   report: import('#lib/realtime/reports.js').ReportRow;
	 *   role: 'reporter' | 'operator' | null;
	 *   currentUserId: string | null;
	 *   onStatusUpdated: (updated: import('#lib/realtime/reports.js').ReportRow) => void;
	 *   onDeleted: (reportId: number) => void;
	 *   onPreviewPhoto: (report: import('#lib/realtime/reports.js').ReportRow) => void;
	 * }}
	 */
	let { report, role, currentUserId, onStatusUpdated, onDeleted, onPreviewPhoto } = $props();

	let updating = $state(false);
	let confirmingDelete = $state(false);
	let deleting = $state(false);
	let imageFailed = $state(false);
	let actionError = $state('');

	let progression = $derived(STATUS_PROGRESSION[report.status]);
	let canDelete = $derived(
		role === 'operator' || (Boolean(currentUserId) && currentUserId === report.user_id)
	);

	const STATUS_STYLES = Object.freeze({
		open: {
			label: 'Open',
			dot: 'bg-[#EE3239]',
			classes: 'bg-[#FEF0F1] text-[#C81E25]'
		},
		in_progress: {
			label: 'In Progress',
			dot: 'bg-[#0082C5]',
			classes: 'bg-[#EBF7FD] text-[#006BA3]'
		},
		resolved: {
			label: 'Resolved',
			dot: 'bg-[#008854]',
			classes: 'bg-[#EAF7F1] text-[#006E44]'
		}
	});

	let statusStyle = $derived(STATUS_STYLES[report.status] ?? STATUS_STYLES.open);

	$effect(() => {
		if (report.photo_url) {
			imageFailed = false;
		}
	});

	/**
	 * Format an ISO timestamp deterministically in UTC so SSR and client output match.
	 *
	 * @param {string} isoString
	 * @returns {string}
	 */
	function formatTimestamp(isoString) {
		const date = new Date(isoString);
		if (Number.isNaN(date.getTime())) {
			return isoString;
		}
		return `${new Intl.DateTimeFormat('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'UTC'
		}).format(date)} UTC`;
	}

	async function handleAdvanceStatus() {
		if (role !== 'operator' || !progression || updating) return;

		updating = true;
		actionError = '';

		try {
			const response = await fetch(`/api/reports/${report.id}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ status: progression.nextStatus })
			});

			const payload = await response.json().catch(() => null);

			if (!response.ok || !payload?.data) {
				actionError = payload?.error?.message ?? 'Failed to update report status.';
				return;
			}

			onStatusUpdated(payload.data);
		} catch {
			actionError = 'Network error while updating report status.';
		} finally {
			updating = false;
		}
	}

	async function handleConfirmDelete() {
		if (!canDelete || deleting) return;

		deleting = true;
		actionError = '';

		try {
			const response = await fetch(`/api/reports/${report.id}`, {
				method: 'DELETE'
			});

			const payload = await response.json().catch(() => null);

			if (!response.ok) {
				actionError = payload?.error?.message ?? 'Failed to delete report.';
				confirmingDelete = false;
				return;
			}

			onDeleted(report.id);
		} catch {
			actionError = 'Network error while deleting report.';
			confirmingDelete = false;
		} finally {
			deleting = false;
		}
	}
</script>

<article
	class="rounded-2xl border border-[#E6EAF2] bg-white px-4 py-4 transition hover:border-[#CBD5E1] sm:px-5"
>
	<div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
		<!-- Left: ID pill + thumbnail + details -->
		<div class="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
			<span
				class="hidden shrink-0 items-center justify-center rounded-full bg-[#F4F6FA] px-2.5 py-1 font-mono text-[12px] font-semibold text-[#64748B] tabular-nums sm:inline-flex"
			>
				#{report.id}
			</span>

			{#if report.photo_url && !imageFailed}
				<button
					type="button"
					onclick={() => onPreviewPhoto(report)}
					aria-label={`View full photo evidence for ${report.title}`}
					class="group relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E6EAF2] bg-[#F4F6FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]"
				>
					<img
						src={report.photo_url}
						alt={`Photo evidence for ${report.title} at ${report.location}`}
						loading="lazy"
						onerror={() => (imageFailed = true)}
						class="h-full w-full object-cover transition duration-200 group-hover:scale-105"
					/>
				</button>
			{:else}
				<div
					aria-hidden="true"
					class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#E6EAF2] bg-[#F4F6FA] text-[#94A3B8]"
				>
					<HeroIcon name="photo" class="h-6 w-6" />
				</div>
			{/if}

			<div class="min-w-0 flex-1 space-y-1">
				<div class="flex items-center gap-2">
					<span
						class="inline-flex shrink-0 items-center rounded-full bg-[#F4F6FA] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#64748B] tabular-nums sm:hidden"
					>
						#{report.id}
					</span>
					<h3
						class="truncate font-display text-[15px] leading-snug font-semibold text-[#0F172A] sm:text-[15.5px]"
					>
						{report.title}
					</h3>
				</div>

				<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#64748B]">
					<span class="inline-flex min-w-0 items-center gap-1">
						<HeroIcon name="map-pin" class="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
						<span class="truncate">{report.location}</span>
					</span>
					<span aria-hidden="true" class="hidden text-[#CBD5E1] sm:inline">&middot;</span>
					<time datetime={report.created_at} class="shrink-0 text-[12.5px] text-[#64748B]">
						{formatTimestamp(report.created_at)}
					</time>
				</div>
			</div>
		</div>

		<!-- Right: Status badge + Operator/Owner actions -->
		<div class="flex flex-wrap items-center justify-between gap-2.5 md:shrink-0 md:justify-end">
			<span
				class={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${statusStyle.classes}`}
			>
				<span aria-hidden="true" class={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}></span>
				<span>{statusStyle.label}</span>
			</span>

			{#if role === 'operator' && progression}
				<button
					type="button"
					disabled={updating || deleting}
					onclick={handleAdvanceStatus}
					class={progression.nextStatus === 'in_progress'
						? 'inline-flex h-9 items-center justify-center rounded-full border border-[#0082C5] bg-white px-4 text-[12.5px] font-semibold text-[#0082C5] transition hover:bg-[#EBF7FD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5] disabled:cursor-not-allowed disabled:opacity-60'
						: 'inline-flex h-9 items-center justify-center rounded-full border border-[#008854] bg-white px-4 text-[12.5px] font-semibold text-[#008854] transition hover:bg-[#EAF7F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008854] disabled:cursor-not-allowed disabled:opacity-60'}
				>
					{updating ? 'Updating...' : progression.label}
				</button>
			{/if}

			{#if canDelete}
				{#if confirmingDelete}
					<div class="flex items-center gap-1.5">
						<button
							type="button"
							disabled={deleting}
							onclick={handleConfirmDelete}
							class="inline-flex h-9 items-center justify-center rounded-full bg-[#EE3239] px-3.5 text-[12px] font-semibold text-white transition hover:bg-[#C81E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE3239] disabled:cursor-not-allowed disabled:opacity-60"
						>
							{deleting ? 'Deleting...' : 'Confirm'}
						</button>
						<button
							type="button"
							disabled={deleting}
							onclick={() => (confirmingDelete = false)}
							class="inline-flex h-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#475569] transition hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]"
						>
							Cancel
						</button>
					</div>
				{:else}
					<button
						type="button"
						disabled={updating || deleting}
						aria-label={`Delete report ${report.title}`}
						onclick={() => {
							actionError = '';
							confirmingDelete = true;
						}}
						class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6EAF2] bg-white text-[#64748B] transition hover:border-[#FECDD3] hover:bg-[#FEF0F1] hover:text-[#C81E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE3239] disabled:cursor-not-allowed disabled:opacity-60"
					>
						<HeroIcon name="trash" class="h-4 w-4" />
					</button>
				{/if}
			{/if}
		</div>
	</div>

	{#if actionError}
		<div
			role="alert"
			class="mt-3 flex items-center gap-2 rounded-xl bg-[#FEF0F1] px-3.5 py-2 text-[12.5px] font-medium text-[#C81E25]"
		>
			<HeroIcon name="exclamation-circle" class="h-4 w-4 shrink-0 text-[#EE3239]" />
			<span>{actionError}</span>
		</div>
	{/if}
</article>
