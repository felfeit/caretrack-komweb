<script>
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import CareTrackLogo from '#lib/components/CareTrackLogo.svelte';
	import HeroIcon from '#lib/components/HeroIcon.svelte';
	import PhotoModal from '#lib/components/PhotoModal.svelte';
	import ReportCard from '#lib/components/ReportCard.svelte';
	import ReportForm from '#lib/components/ReportForm.svelte';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import StatusFilter from '#lib/components/StatusFilter.svelte';
	import { reconcileReportCounts, reconcileReportEvent } from '#lib/realtime/reports.js';

	/**
	 * @typedef {import('#lib/realtime/reports.js').ReportRow} ReportRow
	 * @typedef {import('#lib/realtime/reports.js').ReportCounts} ReportCounts
	 * @typedef {import('#lib/realtime/reports.js').StatusFilterValue} StatusFilterValue
	 */

	/**
	 * @type {{
	 *   data: import('./$types').PageData;
	 *   form: import('./$types').ActionData;
	 * }}
	 */
	let { data, form } = $props();

	const TICK_COUNT = 20;
	const TICK_INDICES = Array.from({ length: TICK_COUNT }, (_, idx) => idx);
	const NEW_REPORT_NEXT_QUERY = '?next=%2Freports%3Fnew%3D1';

	/** @type {ReportRow[] | null} */
	let clientReports = $state(null);
	/** @type {ReportCounts | null} */
	let clientCounts = $state(null);
	/** @type {Record<string, import('#lib/realtime/reports.js').ReportStatus> | null} */
	let clientStatusById = $state(null);
	/** @type {StatusFilterValue | null} */
	let clientFilter = $state(null);
	/** @type {string | null} */
	let clientError = $state(null);
	let loadingFilter = $state(false);
	let realtimeConnected = $state(false);
	let searchQuery = $state('');
	let mobileSidebarOpen = $state(false);
	/** @type {boolean | null} */
	let modalOpenOverride = $state(null);
	let successBanner = $state('');
	/** @type {ReportRow | null} */
	let previewReport = $state(null);
	/** @type {HTMLInputElement | null} */
	let searchInputEl = $state(null);
	let requestCounter = 0;

	let reports = $derived(clientReports ?? data.reports);
	let counts = $derived(clientCounts ?? data.counts);
	let statusById = $derived(clientStatusById ?? data.statusById);
	let activeFilter = $derived(clientFilter ?? data.activeFilter);
	let listError = $derived(clientError ?? data.loadError);
	let newModalOpen = $derived(
		Boolean(data.user) && (modalOpenOverride ?? Boolean(data.openNewModal))
	);

	let filteredReports = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		if (!query) return reports;
		return reports.filter(
			(item) =>
				item.title.toLowerCase().includes(query) ||
				item.location.toLowerCase().includes(query) ||
				`#${item.id}`.includes(query)
		);
	});

	/**
	 * Compute percentage share against total reports.
	 *
	 * @param {number} value
	 * @param {number} total
	 * @returns {number}
	 */
	function toPercent(value, total) {
		if (total <= 0) return 0;
		return Math.round((value / total) * 100);
	}

	/**
	 * Compute how many barcode ticks (out of 20) should be lit.
	 *
	 * @param {number} value
	 * @param {number} total
	 * @returns {number}
	 */
	function filledTicks(value, total) {
		if (value <= 0 || total <= 0) return 0;
		return Math.max(1, Math.min(TICK_COUNT, Math.round((value / total) * TICK_COUNT)));
	}

	/**
	 * Format counts with a leading zero for single digits to match Figma tabular display.
	 *
	 * @param {number} value
	 * @returns {string}
	 */
	function formatCount(value) {
		return value < 10 ? `0${value}` : String(value);
	}

	let openPct = $derived(toPercent(counts.open, counts.total));
	let inProgressPct = $derived(toPercent(counts.in_progress, counts.total));
	let resolvedPct = $derived(toPercent(counts.resolved, counts.total));

	let totalTicks = $derived(counts.total > 0 ? TICK_COUNT : 0);
	let openTicks = $derived(filledTicks(counts.open, counts.total));
	let inProgressTicks = $derived(filledTicks(counts.in_progress, counts.total));
	let resolvedTicks = $derived(filledTicks(counts.resolved, counts.total));

	/**
	 * Apply a Realtime or local report mutation to both the visible list and global KPI counts.
	 *
	 * @param {import('#lib/realtime/reports.js').RealtimeReportPayload} payload
	 */
	function applyReportMutation(payload) {
		clientReports = reconcileReportEvent(reports, payload, activeFilter);
		const nextState = reconcileReportCounts(counts, statusById, payload);
		clientCounts = nextState.counts;
		clientStatusById = nextState.statusById;
	}

	$effect(() => {
		const created = form?.action === 'create' && 'data' in form ? form.data : null;
		if (!created) return;

		untrack(() => {
			applyReportMutation({ eventType: 'INSERT', new: created });
		});
	});

	$effect(() => {
		const supabase = data.supabase;
		if (!supabase) return;

		const channel = supabase
			.channel('reports-changes')
			.on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, (payload) => {
				applyReportMutation(payload);
			})
			.subscribe((status) => {
				realtimeConnected = status === 'SUBSCRIBED';
			});

		return () => {
			realtimeConnected = false;
			supabase.removeChannel(channel);
		};
	});

	function openNewReportModal() {
		if (!data.user) return;
		successBanner = '';
		modalOpenOverride = true;
	}

	function closeNewReportModal() {
		modalOpenOverride = false;
		if (typeof window !== 'undefined') {
			const nextUrl = new URL(window.location.href);
			if (nextUrl.searchParams.has('new')) {
				nextUrl.searchParams.delete('new');
				window.history.replaceState(window.history.state, '', nextUrl);
			}
		}
	}

	/**
	 * @param {ReportRow} created
	 */
	function handleReportCreated(created) {
		applyReportMutation({ eventType: 'INSERT', new: created });
		successBanner = `Report #${created.id} "${created.title}" submitted successfully.`;
	}

	/**
	 * Fetch filtered reports via `GET /api/reports` without tearing down the Realtime channel.
	 *
	 * @param {StatusFilterValue} nextFilter
	 */
	async function handleSelectFilter(nextFilter) {
		const currentRequest = ++requestCounter;
		clientFilter = nextFilter;
		loadingFilter = true;
		clientError = '';

		if (typeof window !== 'undefined') {
			const nextUrl = new URL(window.location.href);
			if (nextFilter === 'all') {
				nextUrl.searchParams.delete('status');
			} else {
				nextUrl.searchParams.set('status', nextFilter);
			}
			window.history.replaceState(window.history.state, '', nextUrl);
		}

		try {
			const endpoint =
				nextFilter === 'all'
					? '/api/reports'
					: `/api/reports?status=${encodeURIComponent(nextFilter)}`;
			const response = await fetch(endpoint);
			const payload = await response.json().catch(() => null);

			if (currentRequest !== requestCounter) return;

			if (!response.ok || !Array.isArray(payload?.data)) {
				clientError = payload?.error?.message ?? 'Failed to load facility damage reports.';
				return;
			}

			clientReports = payload.data;
		} catch {
			if (currentRequest !== requestCounter) return;
			clientError = 'Network error while loading facility damage reports.';
		} finally {
			if (currentRequest === requestCounter) {
				loadingFilter = false;
			}
		}
	}

	/** @param {ReportRow} updated */
	function handleStatusUpdated(updated) {
		applyReportMutation({ eventType: 'UPDATE', new: updated });
	}

	/** @param {number} reportId */
	function handleDeleted(reportId) {
		if (previewReport?.id === reportId) {
			previewReport = null;
		}
		applyReportMutation({ eventType: 'DELETE', old: { id: reportId } });
	}

	/**
	 * Global keyboard shortcut (`⌘K` / `Ctrl+K`) to focus the search input.
	 *
	 * @param {KeyboardEvent} event
	 */
	function handleWindowKeydown(event) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			searchInputEl?.focus();
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>Facility Reports - CareTrack</title>
</svelte:head>

<div class="flex min-h-screen bg-canvas text-charcoal">
	<a
		href="#reports-main"
		class="sr-only text-sm font-semibold text-white shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#0B1221] focus:px-4 focus:py-2"
	>
		Skip to main content
	</a>

	<Sidebar
		user={data.user}
		role={data.role}
		{activeFilter}
		loading={loadingFilter}
		mobileOpen={mobileSidebarOpen}
		onSelectFilter={handleSelectFilter}
		onCloseMobile={() => (mobileSidebarOpen = false)}
	/>

	<div class="flex min-w-0 flex-1 flex-col">
		<!-- Mobile top bar (< 1024px) -->
		<header
			class="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border-hairline bg-white px-4 lg:hidden"
		>
			<div class="flex items-center gap-2.5">
				<button
					type="button"
					onclick={() => (mobileSidebarOpen = true)}
					aria-label="Open navigation menu"
					class="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-body transition hover:bg-surface-hover hover:text-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
				>
					<HeroIcon name="bars-3" class="h-5 w-5" />
				</button>
				<a
					href={resolve('/')}
					class="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
				>
					<CareTrackLogo id="reports-mobile-logo" size="sm" />
				</a>
			</div>

			{#if data.user}
				<button
					type="button"
					onclick={openNewReportModal}
					class="inline-flex h-9 items-center gap-1.5 rounded-full bg-upj-blue px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-upj-blue-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
				>
					<HeroIcon name="plus" class="h-4 w-4" />
					<span>New Report</span>
				</button>
			{:else}
				<a
					href={resolve('/auth/login')}
					class="inline-flex h-9 items-center justify-center rounded-full bg-upj-green px-4 text-[12.5px] font-semibold text-white transition hover:bg-upj-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-green"
				>
					Sign in
				</a>
			{/if}
		</header>

		<main id="reports-main" class="mx-auto w-full max-w-300 flex-1 px-4 py-6 sm:px-6 lg:px-8">
			<!-- Workspace Top Bar -->
			<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div class="relative w-full sm:max-w-95">
					<label for="report-search" class="sr-only"> Search reports by title or location </label>
					<span
						aria-hidden="true"
						class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
					>
						<HeroIcon name="magnifying-glass" class="h-4 w-4" />
					</span>
					<input
						bind:this={searchInputEl}
						id="report-search"
						type="search"
						bind:value={searchQuery}
						placeholder="Search reports by title or location..."
						class="h-11 w-full rounded-full border border-border-hairline bg-white pr-14 pl-10 text-[13.5px] text-charcoal placeholder:text-slate-400 focus:border-upj-blue focus:ring-2 focus:ring-upj-blue/15 focus:outline-none"
					/>
					<kbd
						aria-hidden="true"
						class="pointer-events-none absolute top-1/2 right-3.5 hidden -translate-y-1/2 rounded-md border border-border-hairline bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-muted sm:inline-block"
					>
						&#8984;K
					</kbd>
				</div>

				<div class="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
					<span
						role="status"
						class={realtimeConnected
							? 'inline-flex h-10 items-center gap-2 rounded-full border border-border-hairline bg-white px-3.5 text-[12.5px] font-semibold text-upj-green-dark'
							: 'inline-flex h-10 items-center gap-2 rounded-full border border-border-hairline bg-white px-3.5 text-[12.5px] font-medium text-slate-muted'}
					>
						<span
							aria-hidden="true"
							class={realtimeConnected
								? 'h-2 w-2 rounded-full bg-upj-green'
								: 'h-2 w-2 rounded-full bg-slate-300'}
						></span>
						<span>{realtimeConnected ? 'Live updates active' : 'Connecting live sync...'}</span>
					</span>

					{#if data.user}
						<button
							type="button"
							onclick={openNewReportModal}
							class="hidden h-10 items-center gap-1.5 rounded-full bg-upj-blue px-5 text-[13.5px] font-semibold text-white transition hover:bg-upj-blue-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue lg:inline-flex"
						>
							<HeroIcon name="plus" class="h-4 w-4" />
							<span>New Report</span>
						</button>
					{/if}
				</div>
			</div>

			<!-- Page Heading -->
			<div class="mt-7">
				<h1
					class="font-display text-[26px] leading-tight font-bold tracking-tight text-charcoal sm:text-[28px]"
				>
					Facility Reports
				</h1>
				<p class="mt-1 text-sm text-slate-muted">
					Live campus facility damage tracking and repair queue for Universitas Pembangunan Jaya.
				</p>
			</div>

			<!-- 4 KPI Barcode Metric Cards -->
			<section
				aria-label="Report status metrics"
				class="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4"
			>
				<!-- Total Reports -->
				<button
					type="button"
					onclick={() => handleSelectFilter('all')}
					aria-pressed={activeFilter === 'all'}
					class={`group rounded-2xl border bg-white p-4 text-left transition sm:p-5 ${
						activeFilter === 'all'
							? 'border-upj-blue ring-2 ring-upj-blue/15'
							: 'border-border-hairline hover:border-slate-300'
					}`}
				>
					<div class="flex items-center justify-between gap-2">
						<span class="text-[13px] font-semibold text-slate-body"> Total Reports </span>
						<span
							aria-hidden="true"
							class="flex h-8 w-8 items-center justify-center rounded-xl bg-canvas text-slate-body"
						>
							<HeroIcon name="clipboard-document-list" class="h-4 w-4" />
						</span>
					</div>

					<p
						class="mt-3 font-display text-[32px] leading-none font-bold tracking-[-0.03em] text-charcoal tabular-nums"
					>
						{formatCount(counts.total)}
					</p>

					<div aria-hidden="true" class="mt-4 flex h-5 items-end gap-0.75">
						{#each TICK_INDICES as idx (idx)}
							<span
								class={`h-full flex-1 rounded-full ${
									idx < totalTicks
										? idx % 3 === 0
											? 'bg-upj-blue'
											: 'bg-charcoal'
										: 'bg-border-hairline'
								}`}
							></span>
						{/each}
					</div>

					<div class="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-slate-muted">
						<span>All campus tickets</span>
						<span class="font-semibold text-charcoal tabular-nums">100%</span>
					</div>
				</button>

				<!-- Open -->
				<button
					type="button"
					onclick={() => handleSelectFilter('open')}
					aria-pressed={activeFilter === 'open'}
					class={`group rounded-2xl border bg-white p-4 text-left transition sm:p-5 ${
						activeFilter === 'open'
							? 'border-upj-red ring-2 ring-upj-red/15'
							: 'border-border-hairline hover:border-slate-300'
					}`}
				>
					<div class="flex items-center justify-between gap-2">
						<span class="text-[13px] font-semibold text-slate-body"> Open </span>
						<span
							aria-hidden="true"
							class="flex h-8 w-8 items-center justify-center rounded-xl bg-upj-red-soft text-upj-red"
						>
							<HeroIcon name="exclamation-circle" class="h-4 w-4" />
						</span>
					</div>

					<p
						class="mt-3 font-display text-[32px] leading-none font-bold tracking-[-0.03em] text-charcoal tabular-nums"
					>
						{formatCount(counts.open)}
					</p>

					<div aria-hidden="true" class="mt-4 flex h-5 items-end gap-0.75">
						{#each TICK_INDICES as idx (idx)}
							<span
								class={`h-full flex-1 rounded-full ${
									idx < openTicks ? 'bg-upj-red' : 'bg-border-hairline'
								}`}
							></span>
						{/each}
					</div>

					<div class="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-slate-muted">
						<span>Needs triage</span>
						<span
							class="rounded-full bg-[#0B1221] px-2 py-0.5 text-[10.5px] font-semibold text-white tabular-nums"
						>
							{openPct}% of total
						</span>
					</div>
				</button>

				<!-- In Progress -->
				<button
					type="button"
					onclick={() => handleSelectFilter('in_progress')}
					aria-pressed={activeFilter === 'in_progress'}
					class={`group rounded-2xl border bg-white p-4 text-left transition sm:p-5 ${
						activeFilter === 'in_progress'
							? 'border-upj-blue ring-2 ring-upj-blue/15'
							: 'border-border-hairline hover:border-slate-300'
					}`}
				>
					<div class="flex items-center justify-between gap-2">
						<span class="text-[13px] font-semibold text-slate-body"> In Progress </span>
						<span
							aria-hidden="true"
							class="flex h-8 w-8 items-center justify-center rounded-xl bg-upj-blue-soft text-upj-blue"
						>
							<HeroIcon name="clock" class="h-4 w-4" />
						</span>
					</div>

					<p
						class="mt-3 font-display text-[32px] leading-none font-bold tracking-[-0.03em] text-charcoal tabular-nums"
					>
						{formatCount(counts.in_progress)}
					</p>

					<div aria-hidden="true" class="mt-4 flex h-5 items-end gap-0.75">
						{#each TICK_INDICES as idx (idx)}
							<span
								class={`h-full flex-1 rounded-full ${
									idx < inProgressTicks ? 'bg-upj-blue' : 'bg-border-hairline'
								}`}
							></span>
						{/each}
					</div>

					<div class="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-slate-muted">
						<span>Active repair</span>
						<span class="font-semibold text-upj-blue-dark tabular-nums">
							{inProgressPct}% active
						</span>
					</div>
				</button>

				<!-- Resolved -->
				<button
					type="button"
					onclick={() => handleSelectFilter('resolved')}
					aria-pressed={activeFilter === 'resolved'}
					class={`group rounded-2xl border bg-white p-4 text-left transition sm:p-5 ${
						activeFilter === 'resolved'
							? 'border-upj-green ring-2 ring-upj-green/15'
							: 'border-border-hairline hover:border-slate-300'
					}`}
				>
					<div class="flex items-center justify-between gap-2">
						<span class="text-[13px] font-semibold text-slate-body"> Resolved </span>
						<span
							aria-hidden="true"
							class="flex h-8 w-8 items-center justify-center rounded-xl bg-upj-green-soft text-upj-green"
						>
							<HeroIcon name="check-circle" class="h-4 w-4" />
						</span>
					</div>

					<p
						class="mt-3 font-display text-[32px] leading-none font-bold tracking-[-0.03em] text-charcoal tabular-nums"
					>
						{formatCount(counts.resolved)}
					</p>

					<div aria-hidden="true" class="mt-4 flex h-5 items-end gap-0.75">
						{#each TICK_INDICES as idx (idx)}
							<span
								class={`h-full flex-1 rounded-full ${
									idx < resolvedTicks ? 'bg-upj-green' : 'bg-border-hairline'
								}`}
							></span>
						{/each}
					</div>

					<div class="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-slate-muted">
						<span>Completed</span>
						<span class="font-semibold text-upj-green-dark tabular-nums">
							{resolvedPct}% completed
						</span>
					</div>
				</button>
			</section>

			<!-- Guest Read-Only Callout Banner -->
			{#if !data.user}
				<section
					aria-label="Sign in prompt"
					class="relative mt-5 overflow-hidden rounded-2xl border border-border-hairline bg-white pl-1"
				>
					<div
						aria-hidden="true"
						class="absolute inset-y-0 left-0 w-1.5 bg-linear-to-b from-upj-green via-upj-blue to-upj-red"
					></div>
					<div
						class="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
					>
						<div class="space-y-0.5">
							<p class="font-display text-[15px] font-bold text-charcoal">
								Sign in to report a damaged facility.
							</p>
							<p class="text-[13px] text-slate-muted">
								Guests can browse live reports. Sign in with your campus account to submit new
								tickets or upload photo evidence.
							</p>
						</div>

						<div class="flex shrink-0 flex-wrap items-center gap-2.5">
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={`/auth/login${NEW_REPORT_NEXT_QUERY}`}
								class="inline-flex h-10 items-center justify-center rounded-full bg-upj-green px-5 text-[13px] font-semibold text-white transition hover:bg-upj-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-green"
							>
								Sign in
							</a>
							<a
								href={`/auth/register${NEW_REPORT_NEXT_QUERY}`}
								class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-[13px] font-semibold text-charcoal transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
							>
								Create account
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</div>
					</div>
				</section>
			{/if}

			{#if successBanner}
				<div
					role="status"
					class="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-green-200 bg-upj-green-soft px-4 py-3 text-[13.5px] font-medium text-upj-green-dark"
				>
					<div class="flex items-center gap-2.5">
						<HeroIcon name="check-circle" class="h-5 w-5 shrink-0 text-upj-green" />
						<span>{successBanner}</span>
					</div>
					<button
						type="button"
						onclick={() => (successBanner = '')}
						aria-label="Dismiss notification"
						class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-upj-green-dark transition hover:bg-green-100"
					>
						<HeroIcon name="x-mark" class="h-4 w-4" />
					</button>
				</div>
			{/if}

			<!-- Recent Reports Section -->
			<section aria-labelledby="reports-list-heading" class="mt-7 space-y-4">
				<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div class="flex items-center gap-2.5">
						<h2
							id="reports-list-heading"
							class="font-display text-lg font-bold tracking-[-0.015em] text-charcoal"
						>
							Recent Reports
						</h2>
						<span
							class="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-body tabular-nums ring-1 ring-border-hairline"
						>
							{filteredReports.length}
						</span>
					</div>

					<StatusFilter {activeFilter} loading={loadingFilter} onSelect={handleSelectFilter} />
				</div>

				{#if listError}
					<div
						role="alert"
						class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-upj-red-soft p-4 text-[13.5px] font-medium text-upj-red-dark"
					>
						<div class="flex items-center gap-2.5">
							<HeroIcon name="exclamation-circle" class="h-5 w-5 shrink-0 text-upj-red" />
							<span>{listError}</span>
						</div>
						<button
							type="button"
							onclick={() => handleSelectFilter(activeFilter)}
							class="rounded-full border border-rose-200 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-upj-red-dark transition hover:bg-upj-red-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-red"
						>
							Retry
						</button>
					</div>
				{:else if loadingFilter}
					<div role="status" aria-live="polite" class="space-y-3">
						<p class="sr-only">Loading facility damage reports...</p>
						{#each [1, 2, 3] as placeholder (placeholder)}
							<div
								class="flex animate-pulse items-center justify-between gap-4 rounded-2xl border border-border-hairline bg-white px-5 py-4"
							>
								<div class="flex flex-1 items-center gap-4">
									<div class="h-6 w-10 rounded-full bg-surface-hover"></div>
									<div class="h-14 w-14 rounded-xl bg-surface-hover"></div>
									<div class="flex-1 space-y-2">
										<div class="h-4 w-2/5 rounded bg-border-hairline"></div>
										<div class="h-3 w-1/3 rounded bg-surface-hover"></div>
									</div>
								</div>
								<div class="h-7 w-24 rounded-full bg-surface-hover"></div>
							</div>
						{/each}
					</div>
				{:else if filteredReports.length === 0}
					<div
						class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"
					>
						<p class="font-display text-[15px] font-semibold text-charcoal">
							{#if searchQuery.trim()}
								No reports match &ldquo;{searchQuery.trim()}&rdquo;.
							{:else if activeFilter === 'all'}
								No facility damage reports yet.
							{:else}
								No reports with status &ldquo;{activeFilter.replace('_', ' ')}&rdquo;.
							{/if}
						</p>
						<p class="mt-1 text-[13px] text-slate-muted">
							{#if searchQuery.trim()}
								Try a different title, building, or room keyword.
							{:else if activeFilter === 'all'}
								New reports appear here automatically as soon as they are submitted.
							{:else}
								Select another status filter or wait for live updates.
							{/if}
						</p>
						{#if searchQuery.trim()}
							<button
								type="button"
								onclick={() => (searchQuery = '')}
								class="mt-4 inline-flex h-9 items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-[12.5px] font-semibold text-charcoal transition hover:bg-slate-50"
							>
								Clear search
							</button>
						{/if}
					</div>
				{:else}
					<div class="space-y-3">
						{#each filteredReports as report (report.id)}
							<ReportCard
								{report}
								role={data.role}
								currentUserId={data.user?.id ?? null}
								onStatusUpdated={handleStatusUpdated}
								onDeleted={handleDeleted}
								onPreviewPhoto={(selected) => (previewReport = selected)}
							/>
						{/each}
					</div>
				{/if}
			</section>
		</main>
	</div>
</div>

{#if data.user}
	<ReportForm
		open={newModalOpen}
		{form}
		onClose={closeNewReportModal}
		onCreated={handleReportCreated}
	/>
{/if}

<PhotoModal report={previewReport} onClose={() => (previewReport = null)} />
