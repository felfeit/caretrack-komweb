<script>
	import { resolve } from '$app/paths';
	import CareTrackLogo from '#lib/components/CareTrackLogo.svelte';
	import HeroIcon from '#lib/components/HeroIcon.svelte';

	/**
	 * @type {{
	 *   data: import('./$types').PageData;
	 * }}
	 */
	let { data } = $props();

	let mobileMenuOpen = $state(false);

	/** @typedef {'photo-guide' | 'status-lifecycle' | 'roles-permissions'} GuideId */

	/** @type {GuideId | null} */
	let activeGuideId = $state(/** @type {GuideId | null} */ (null));
	/** @type {HTMLButtonElement | null} */
	let guideCloseButtonEl = $state(null);

	const DOCS_URL = 'https://github.com/felfeit/caretrack-komweb/tree/main/documents';

	/**
	 * @type {Readonly<Record<GuideId, {
	 *   category: string;
	 *   title: string;
	 *   icon: 'photo' | 'clock' | 'lock-closed';
	 *   pillClasses: string;
	 *   bulletIconClass: string;
	 *   bullets: readonly string[];
	 *   ctaLabel: string;
	 *   ctaHref: '/reports' | '/reports?new=1';
	 *   ctaClasses: string;
	 * }>>}
	 */
	const GUIDE_CONTENT = Object.freeze({
		'photo-guide': {
			category: 'Photo Evidence Guide',
			title: 'How to capture clear damage photos for faster facility triage',
			icon: 'photo',
			pillClasses: 'bg-upj-blue-soft text-upj-blue-dark',
			bulletIconClass: 'text-upj-blue',
			bullets: [
				'Frame the damaged equipment or surface clearly so operators can spot the issue immediately.',
				'Turn on room lighting or step closer to avoid dark, blurry, or out-of-focus shots.',
				'Upload files in JPEG, PNG, or WebP format under 5 MB for instant validation and preview.',
				'Pair the photo with the exact building, floor, and room number in the Location field.'
			],
			ctaLabel: 'Report a Facility',
			ctaHref: '/reports?new=1',
			ctaClasses: 'bg-upj-green hover:bg-upj-green-dark focus-visible:outline-upj-green'
		},
		'status-lifecycle': {
			category: 'Status Lifecycle Rules',
			title: 'Understanding Open, In Progress, and Resolved status rules',
			icon: 'clock',
			pillClasses: 'bg-upj-red-soft text-upj-red-dark',
			bulletIconClass: 'text-upj-red',
			bullets: [
				'Every new campus facility submission starts automatically in the Open queue for review.',
				'Facility operators advance tickets to In Progress as soon as inspection or repair work begins.',
				'Once the facility is fixed and verified, operators mark the report Resolved.',
				'All status transitions sync live across open browser tabs via Supabase Realtime with no refresh.'
			],
			ctaLabel: 'Browse Live Reports',
			ctaHref: '/reports',
			ctaClasses: 'bg-upj-blue hover:bg-upj-blue-dark focus-visible:outline-upj-blue'
		},
		'roles-permissions': {
			category: 'Roles & Permissions',
			title: 'Inside CareTrack: Reporter vs. Operator permissions and live sync',
			icon: 'lock-closed',
			pillClasses: 'bg-upj-green-soft text-upj-green-dark',
			bulletIconClass: 'text-upj-green',
			bullets: [
				'Guests can browse the live campus queue and filter statuses in read-only mode.',
				'Reporters (the default role for new accounts) can submit damage reports and delete their own tickets.',
				'Operators can triage reports across Open, In Progress, and Resolved, and moderate any ticket.',
				'Every permission is enforced server-side and in PostgreSQL via Supabase Row Level Security (RLS).'
			],
			ctaLabel: 'Browse Live Reports',
			ctaHref: '/reports',
			ctaClasses: 'bg-upj-blue hover:bg-upj-blue-dark focus-visible:outline-upj-blue'
		}
	});

	let activeGuide = $derived(activeGuideId ? GUIDE_CONTENT[activeGuideId] : null);

	$effect(() => {
		if (activeGuideId) {
			guideCloseButtonEl?.focus();
		}
	});

	/** @param {GuideId} guideId */
	function openGuide(guideId) {
		activeGuideId = guideId;
	}

	function closeGuide() {
		activeGuideId = null;
	}

	/** @param {KeyboardEvent} event */
	function handleWindowKeydown(event) {
		if (activeGuideId && event.key === 'Escape') {
			event.preventDefault();
			closeGuide();
		}
	}

	/** @param {MouseEvent} event */
	function handleGuideBackdropClick(event) {
		if (event.target === event.currentTarget) {
			closeGuide();
		}
	}

	/** @typedef {'all' | 'open' | 'in_progress' | 'resolved'} PreviewFilter */

	/** @type {PreviewFilter} */
	let previewFilter = $state('in_progress');

	const LIFECYCLE_PREVIEWS = Object.freeze({
		all: {
			ticketId: '#12',
			title: 'Broken projector in Room 201',
			location: 'Engineering Building, 2nd Floor',
			stageHeading: 'All Stages',
			activeStep: 3,
			updatedBy: 'Reporter & Operator',
			sync: 'Realtime active',
			photo: 'JPEG, PNG, WebP (<= 5 MB)',
			summary: 'Viewing full lifecycle from open submission to operator resolution.'
		},
		open: {
			ticketId: '#12',
			title: 'Broken projector in Room 201',
			location: 'Engineering Building, 2nd Floor',
			stageHeading: 'Open',
			activeStep: 1,
			updatedBy: 'Campus Reporter',
			sync: 'Realtime active',
			photo: 'JPEG attached',
			summary: 'Newly submitted ticket waiting for facility operator triage.'
		},
		in_progress: {
			ticketId: '#12',
			title: 'Broken projector in Room 201',
			location: 'Engineering Building, 2nd Floor',
			stageHeading: 'In Progress',
			activeStep: 2,
			updatedBy: 'Operator',
			sync: 'Realtime active',
			photo: 'JPEG attached',
			summary: 'Facility operator has started repair work and status synced live.'
		},
		resolved: {
			ticketId: '#09',
			title: 'Main entrance door closer fixed',
			location: 'Central Library, Ground Floor',
			stageHeading: 'Resolved',
			activeStep: 3,
			updatedBy: 'Operator',
			sync: 'Realtime active',
			photo: 'WebP attached',
			summary: 'Repair verified complete and broadcast to all connected browsers.'
		}
	});

	const PREVIEW_FILTERS = Object.freeze([
		{ value: /** @type {const} */ ('all'), label: 'All' },
		{ value: /** @type {const} */ ('open'), label: 'Open' },
		{ value: /** @type {const} */ ('in_progress'), label: 'In Progress' },
		{ value: /** @type {const} */ ('resolved'), label: 'Resolved' }
	]);

	/** @type {ReadonlyArray<{ label: string; icon: 'video-camera' | 'snowflake' | 'light-bulb' | 'academic-cap' | 'lock-closed' | 'droplet' | 'bolt' | 'wifi'; color: string }>} */
	const FACILITY_CATEGORIES = Object.freeze([
		{ label: 'Projectors & AV', icon: 'video-camera', color: 'text-upj-red' },
		{ label: 'AC & Cooling', icon: 'snowflake', color: 'text-upj-blue' },
		{ label: 'Lighting', icon: 'light-bulb', color: 'text-upj-green' },
		{ label: 'Desks & Chairs', icon: 'academic-cap', color: 'text-slate-700' },
		{ label: 'Doors & Locks', icon: 'lock-closed', color: 'text-slate-body' },
		{ label: 'Restrooms', icon: 'droplet', color: 'text-upj-blue' },
		{ label: 'Power Outlets', icon: 'bolt', color: 'text-upj-red' },
		{ label: 'Network & Labs', icon: 'wifi', color: 'text-upj-green' }
	]);

	let currentPreview = $derived(
		LIFECYCLE_PREVIEWS[previewFilter] ?? LIFECYCLE_PREVIEWS.in_progress
	);

	function closeMobileMenu() {
		mobileMenuOpen = false;
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>CareTrack - Spot the damage. Track it live.</title>
	<meta
		name="description"
		content="Report broken campus facilities at Universitas Pembangunan Jaya with photo evidence and follow every repair stage in real time."
	/>
</svelte:head>

<div class="flex min-h-screen flex-col bg-canvas text-charcoal">
	<a
		href="#landing-main"
		class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-charcoal focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
	>
		Skip to main content
	</a>

	<!-- 1. Sticky Top Navbar -->
	<header class="sticky top-0 z-40 border-b border-border-hairline bg-white">
		<nav
			aria-label="Primary navigation"
			class="mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
		>
			<a
				href={resolve('/')}
				class="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
			>
				<CareTrackLogo id="landing-nav-logo" size="md" />
			</a>

			<div class="hidden items-center gap-6 md:flex">
				<a
					href={resolve('/#how-it-works')}
					class="text-sm font-medium text-slate-body transition hover:text-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
				>
					How It Works
				</a>
				<div class="flex items-center gap-3">
					{#if data.user}
						<a
							href={resolve('/reports')}
							class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-charcoal transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
						>
							Open Dashboard
						</a>
					{:else}
						<a
							href={resolve('/auth/login')}
							class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-charcoal transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
						>
							Sign in
						</a>
					{/if}
					<a
						href={resolve('/reports?new=1')}
						class="inline-flex h-10 items-center justify-center rounded-full bg-upj-green px-5 text-sm font-semibold text-white transition hover:bg-upj-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-green"
					>
						Report Now
					</a>
				</div>
			</div>

			<button
				type="button"
				aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
				aria-expanded={mobileMenuOpen}
				aria-controls="landing-mobile-menu"
				onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
				class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-hairline bg-white text-charcoal transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue md:hidden"
			>
				<HeroIcon name={mobileMenuOpen ? 'x-mark' : 'bars-3'} class="h-5 w-5" />
			</button>
		</nav>

		{#if mobileMenuOpen}
			<div
				id="landing-mobile-menu"
				class="border-t border-border-hairline bg-white px-4 py-4 md:hidden"
			>
				<div class="flex flex-col gap-2.5">
					<a
						href={resolve('/#how-it-works')}
						onclick={closeMobileMenu}
						class="rounded-xl px-3.5 py-2.5 text-sm font-medium text-charcoal hover:bg-surface-hover"
					>
						How It Works
					</a>
					<div class="my-0.5 border-t border-border-hairline"></div>
					{#if data.user}
						<a
							href={resolve('/reports')}
							onclick={closeMobileMenu}
							class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-charcoal hover:bg-slate-50"
						>
							Open Dashboard
						</a>
					{:else}
						<a
							href={resolve('/auth/login')}
							onclick={closeMobileMenu}
							class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-charcoal hover:bg-slate-50"
						>
							Sign in
						</a>
					{/if}
					<a
						href={resolve('/reports?new=1')}
						onclick={closeMobileMenu}
						class="inline-flex h-10 items-center justify-center rounded-full bg-upj-green px-5 text-sm font-semibold text-white hover:bg-upj-green-dark"
					>
						Report Now
					</a>
				</div>
			</div>
		{/if}
	</header>

	<main id="landing-main" class="flex-1">
		<!-- 2. Asymmetric 2-Column Hero Section -->
		<section class="bg-linear-to-b from-white via-[#FAFBFD] to-canvas">
			<div class="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
				<div class="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
					<!-- Left Column -->
					<div class="lg:col-span-6">
						<h1
							class="font-display text-[42px] leading-[1.08] font-extrabold tracking-[-0.03em] text-obsidian sm:text-[54px] lg:text-[58px]"
						>
							<span class="block">Spot the damage.</span>
							<span class="block text-upj-green">Track it live.</span>
						</h1>

						<p class="mt-5 max-w-110 text-[15px] leading-[1.6] text-slate-body sm:text-base">
							Report broken campus facilities at Universitas Pembangunan Jaya with photo evidence
							and follow every repair stage in real time.
						</p>

						<div class="mt-8 flex flex-col items-start gap-3">
							<a
								href={resolve('/reports?new=1')}
								class="inline-flex h-12 w-full items-center justify-center rounded-full bg-upj-green px-7 text-sm font-semibold text-white transition hover:bg-upj-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-green sm:w-56"
							>
								Report a Facility
							</a>
							<a
								href={resolve('/reports')}
								class="inline-flex h-12 w-full items-center justify-center rounded-full border border-slate-300 bg-white px-7 text-sm font-semibold text-charcoal transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue sm:w-56"
							>
								Browse Live Reports
							</a>
						</div>
					</div>

					<!-- Right Column: Rounded Backdrop + 4 Floating Chips + Center Phone Mockup -->
					<div class="lg:col-span-6">
						<div
							class="relative mx-auto flex min-h-102.5 w-full max-w-130 items-center justify-center rounded-[28px] border border-border-hairline bg-[#F3F6FA] px-5 py-9 sm:min-h-112.5 sm:px-8 sm:py-10"
						>
							<!-- Top-Left Chip: Projector -->
							<div
								aria-hidden="true"
								class="pointer-events-none absolute top-7 left-5 z-0 hidden items-center gap-3 rounded-2xl border border-border-hairline/80 bg-white px-4 py-3 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)] sm:inline-flex"
							>
								<span
									class="flex h-9 w-9 items-center justify-center rounded-xl bg-upj-red-soft text-upj-red"
								>
									<HeroIcon name="video-camera" class="h-4 w-4" />
								</span>
								<span class="font-display text-xs font-semibold text-charcoal">Projector</span>
							</div>

							<!-- Top-Right Chip: AC Unit -->
							<div
								aria-hidden="true"
								class="pointer-events-none absolute top-11 right-5 z-0 hidden items-center gap-3 rounded-2xl border border-border-hairline/80 bg-white px-4 py-3 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)] sm:inline-flex"
							>
								<span
									class="flex h-9 w-9 items-center justify-center rounded-xl bg-upj-blue-soft text-upj-blue"
								>
									<HeroIcon name="snowflake" class="h-4 w-4" />
								</span>
								<span class="font-display text-xs font-semibold text-charcoal">AC Unit</span>
							</div>

							<!-- Bottom-Left Chip: Lighting -->
							<div
								aria-hidden="true"
								class="pointer-events-none absolute bottom-10 left-5 z-0 hidden items-center gap-3 rounded-2xl border border-border-hairline/80 bg-white px-4 py-3 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)] sm:inline-flex"
							>
								<span
									class="flex h-9 w-9 items-center justify-center rounded-xl bg-upj-green-soft text-upj-green"
								>
									<HeroIcon name="light-bulb" class="h-4 w-4" />
								</span>
								<span class="font-display text-xs font-semibold text-charcoal">Lighting</span>
							</div>

							<!-- Bottom-Right Chip: Lecture Chair -->
							<div
								aria-hidden="true"
								class="pointer-events-none absolute right-5 bottom-6 z-0 hidden items-center gap-3 rounded-2xl border border-border-hairline/80 bg-white px-4 py-3 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)] sm:inline-flex"
							>
								<span
									class="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-hover text-slate-700"
								>
									<HeroIcon name="academic-cap" class="h-4 w-4" />
								</span>
								<span class="font-display text-xs font-semibold text-charcoal">Lecture Chair</span>
							</div>

							<!-- Center Phone Frame -->
							<div
								class="relative z-10 w-full max-w-67 overflow-hidden rounded-[30px] border-7 border-[#0B1221] bg-slate-50 shadow-[0_24px_48px_-12px_rgba(11,18,33,0.22)]"
							>
								<!-- Phone Header -->
								<div
									class="flex items-center justify-between border-b border-border-hairline bg-white px-4 py-3"
								>
									<p class="font-display text-[13px] font-bold text-charcoal">Facility Reports</p>
									<span
										class="inline-flex items-center gap-1.5 rounded-full bg-upj-green-soft px-2.5 py-0.5 text-[11px] font-semibold text-upj-green"
									>
										<span aria-hidden="true" class="h-1.5 w-1.5 rounded-full bg-upj-green"></span>
										Live
									</span>
								</div>

								<!-- Phone Feed Cards -->
								<div class="space-y-2.5 p-3">
									<!-- Card #12 Open -->
									<div class="rounded-2xl border border-border-hairline bg-white p-3.5 shadow-2xs">
										<div class="flex items-center justify-between gap-2">
											<span class="font-mono text-[11px] font-medium text-slate-muted tabular-nums">
												#12
											</span>
											<span
												class="rounded-full bg-upj-red-soft px-2.5 py-0.5 text-[11px] font-semibold text-upj-red"
											>
												Open
											</span>
										</div>

										<!-- Classroom Ceiling Projector Thumbnail -->
										<div
											class="relative mt-2.5 flex h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-border-hairline bg-linear-to-b from-border-subtle via-[#EEF2F6] to-slate-50"
										>
											<svg
												viewBox="0 0 220 96"
												fill="none"
												xmlns="http://www.w3.org/2000/svg"
												aria-hidden="true"
												class="h-full w-full"
											>
												<!-- Ceiling tile grid -->
												<path
													d="M0 24H220M0 52H220M55 0V96M110 0V96M165 0V96"
													stroke="#CBD5E1"
													stroke-width="1"
												/>
												<!-- Mount pole -->
												<rect x="104" y="0" width="12" height="24" rx="2" fill="#475569" />
												<rect x="92" y="20" width="36" height="6" rx="2" fill="#334155" />
												<!-- Projector body -->
												<rect
													x="66"
													y="26"
													width="88"
													height="34"
													rx="8"
													fill="#FFFFFF"
													stroke="#94A3B8"
													stroke-width="1.5"
												/>
												<rect x="74" y="34" width="22" height="18" rx="4" fill="#1E293B" />
												<circle cx="85" cy="43" r="5" fill="#0082C5" fill-opacity="0.7" />
												<path
													d="M108 37H144M108 43H144M108 49H134"
													stroke="#CBD5E1"
													stroke-width="2"
													stroke-linecap="round"
												/>
												<!-- Status alert LED -->
												<circle cx="142" cy="49" r="2.5" fill="#EE3239" />
											</svg>
										</div>

										<p class="mt-2.5 font-display text-[13px] leading-snug font-bold text-charcoal">
											Broken projector in Room 201
										</p>
										<p class="mt-1 text-[11px] text-slate-muted">Engineering Building · 10m ago</p>

										<!-- Classroom Ceiling Projector Thumbnail -->
										<div
											class="relative mt-2.5 flex h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-border-hairline bg-linear-to-b from-border-subtle via-[#EEF2F6] to-slate-50"
										>
											<svg
												viewBox="0 0 220 96"
												fill="none"
												xmlns="http://www.w3.org/2000/svg"
												aria-hidden="true"
												class="h-full w-full"
											>
												<!-- Ceiling tile grid -->
												<path
													d="M0 24H220M0 52H220M55 0V96M110 0V96M165 0V96"
													stroke="#CBD5E1"
													stroke-width="1"
												/>
												<!-- Mount pole -->
												<rect x="104" y="0" width="12" height="24" rx="2" fill="#475569" />
												<rect x="92" y="20" width="36" height="6" rx="2" fill="#334155" />
												<!-- Projector body -->
												<rect
													x="66"
													y="26"
													width="88"
													height="34"
													rx="8"
													fill="#FFFFFF"
													stroke="#94A3B8"
													stroke-width="1.5"
												/>
												<rect x="74" y="34" width="22" height="18" rx="4" fill="#1E293B" />
												<circle cx="85" cy="43" r="5" fill="#0082C5" fill-opacity="0.7" />
												<path
													d="M108 37H144M108 43H144M108 49H134"
													stroke="#CBD5E1"
													stroke-width="2"
													stroke-linecap="round"
												/>
												<!-- Status alert LED -->
												<circle cx="142" cy="49" r="2.5" fill="#EE3239" />
											</svg>
										</div>

										<p class="mt-2.5 font-display text-[13px] leading-snug font-bold text-charcoal">
											Broken projector in Room 201
										</p>
										<p class="mt-1 text-[11px] text-slate-muted">Engineering Building · 10m ago</p>
									</div>

									<!-- Card Leaking AC Unit -->
									<div
										class="flex items-center justify-between gap-2 rounded-2xl border border-border-hairline bg-white px-3.5 py-3 shadow-2xs"
									>
										<div class="min-w-0">
											<p class="truncate font-display text-xs font-bold text-charcoal">
												Leaking AC unit
											</p>
											<p class="mt-0.5 text-[10px] text-slate-muted">Building A · 1h ago</p>
										</div>
										<span
											class="shrink-0 rounded-full bg-upj-blue-soft px-2.5 py-1 text-[10px] font-semibold text-upj-blue"
										>
											In Progress
										</span>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- 3. How CareTrack Works (#how-it-works) -->
		<section id="how-it-works" class="scroll-mt-20 bg-white py-20 sm:py-24">
			<div class="mx-auto w-full max-w-260 px-4 sm:px-6 lg:px-8">
				<div class="max-w-2xl">
					<h2
						class="font-display text-[32px] leading-[1.15] font-extrabold tracking-tight text-obsidian sm:text-[36px]"
					>
						How CareTrack Works
					</h2>
					<p class="mt-2.5 text-[15px] leading-[1.6] text-slate-body">
						Report an issue once, let facility operators triage it, and watch updates appear live.
					</p>
				</div>

				<div class="mt-10 space-y-6">
					<!-- Card 1: Report -->
					<div
						class="grid overflow-hidden rounded-[20px] border border-border-hairline bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:grid-cols-2"
					>
						<div class="flex flex-col justify-center px-8 py-10 sm:px-12">
							<h3 class="font-display text-[22px] font-bold tracking-[-0.015em] text-upj-red">
								Report
							</h3>
							<p class="mt-3 max-w-95 text-[15px] leading-[1.6] text-slate-body">
								Sign in with your campus account, enter the room location and title, and attach an
								optional photo up to 5 MB.
							</p>
						</div>
						<div
							class="flex min-h-60 items-center justify-center bg-linear-to-br from-upj-red-soft via-[#FFF6F6] to-canvas p-7 sm:p-9 md:min-h-67"
						>
							<div
								class="w-full max-w-85 rounded-2xl border border-upj-red/15 bg-white p-5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.1)]"
							>
								<div class="flex items-center justify-between gap-2">
									<div class="flex items-center gap-2.5">
										<span
											class="flex h-8 w-8 items-center justify-center rounded-xl bg-upj-red-soft text-upj-red"
										>
											<HeroIcon name="camera" class="h-4 w-4" />
										</span>
										<span class="font-display text-xs font-bold text-charcoal">
											New Damage Report
										</span>
									</div>
									<span
										class="rounded-full bg-upj-red-soft px-2.5 py-0.5 text-[11px] font-semibold text-upj-red"
									>
										Open
									</span>
								</div>
								<div class="mt-4 space-y-2.5">
									<div
										class="rounded-xl border border-border-hairline bg-slate-50 px-3 py-2 text-xs font-medium text-charcoal"
									>
										Broken projector in Room 201
									</div>
									<div
										class="flex items-center justify-between rounded-xl border border-border-hairline bg-slate-50 px-3 py-2 text-[11px] text-slate-muted"
									>
										<span>Engineering Building, 2nd Floor</span>
										<span class="font-mono text-[10px] font-semibold text-upj-blue"> 1.4 MB </span>
									</div>
								</div>
							</div>
						</div>
					</div>

					<!-- Card 2: Triage -->
					<div
						class="grid overflow-hidden rounded-[20px] border border-border-hairline bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:grid-cols-2"
					>
						<div class="flex flex-col justify-center px-8 py-10 sm:px-12">
							<h3 class="font-display text-[22px] font-bold tracking-[-0.015em] text-upj-blue">
								Triage
							</h3>
							<p class="mt-3 max-w-95 text-[15px] leading-[1.6] text-slate-body">
								Campus facility operators review incoming reports and advance statuses through Open,
								In Progress, and Resolved.
							</p>
						</div>
						<div
							class="flex min-h-60 items-center justify-center bg-linear-to-br from-upj-blue-soft via-[#F4FAFE] to-canvas p-7 sm:p-9 md:min-h-67"
						>
							<div
								class="w-full max-w-85 rounded-2xl border border-upj-blue/15 bg-white p-5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.1)]"
							>
								<div class="flex items-center justify-between gap-2">
									<div class="flex items-center gap-2.5">
										<span
											class="flex h-8 w-8 items-center justify-center rounded-xl bg-upj-blue-soft text-upj-blue"
										>
											<HeroIcon name="wrench" class="h-4 w-4" />
										</span>
										<span class="font-display text-xs font-bold text-charcoal">
											Operator Queue
										</span>
									</div>
									<span
										class="rounded-full bg-upj-blue-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-upj-blue-dark"
									>
										operator
									</span>
								</div>
								<div
									class="mt-4 flex items-center justify-between gap-2 rounded-xl border border-border-hairline bg-slate-50 px-3 py-2.5"
								>
									<div class="min-w-0">
										<p class="truncate text-xs font-semibold text-charcoal">
											#12 · Room 201 Projector
										</p>
										<p class="text-[10px] text-slate-muted">Engineering Building</p>
									</div>
									<span
										class="shrink-0 rounded-full bg-upj-blue px-3 py-1 text-[11px] font-semibold text-white"
									>
										Start Progress
									</span>
								</div>
							</div>
						</div>
					</div>

					<!-- Card 3: Track live -->
					<div
						class="grid overflow-hidden rounded-[20px] border border-border-hairline bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:grid-cols-2"
					>
						<div class="flex flex-col justify-center px-8 py-10 sm:px-12">
							<h3 class="font-display text-[22px] font-bold tracking-[-0.015em] text-upj-green">
								Track live
							</h3>
							<p class="mt-3 max-w-95 text-[15px] leading-[1.6] text-slate-body">
								Every status change syncs across all open tabs in real time. No manual page refresh
								required.
							</p>
						</div>
						<div
							class="flex min-h-60 items-center justify-center bg-linear-to-br from-upj-green-soft via-[#F4FBF8] to-canvas p-7 sm:p-9 md:min-h-67"
						>
							<div
								class="w-full max-w-85 rounded-2xl border border-upj-green/15 bg-white p-5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.1)]"
							>
								<div class="flex items-center justify-between gap-2">
									<div class="flex items-center gap-2.5">
										<span
											class="flex h-8 w-8 items-center justify-center rounded-xl bg-upj-green-soft text-upj-green"
										>
											<HeroIcon name="check-circle" class="h-4 w-4" />
										</span>
										<span class="font-display text-xs font-bold text-charcoal">
											Realtime Broadcast
										</span>
									</div>
									<span
										class="inline-flex items-center gap-1 rounded-full bg-upj-green-soft px-2.5 py-0.5 text-[11px] font-semibold text-upj-green"
									>
										<span aria-hidden="true" class="h-1.5 w-1.5 rounded-full bg-upj-green"></span>
										Live
									</span>
								</div>
								<div
									class="mt-4 flex items-center justify-between rounded-xl border border-border-hairline bg-slate-50 px-3 py-2.5 text-xs"
								>
									<span class="font-medium text-charcoal">Status synced automatically</span>
									<span
										class="rounded-full bg-upj-green-soft px-2.5 py-0.5 text-[11px] font-semibold text-upj-green"
									>
										Resolved
									</span>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- 4. Dark Interactive Preview Band — Full-Bleed Obsidian (#0B0E14) -->
		<section class="bg-obsidian py-20 text-white sm:py-24">
			<div class="mx-auto w-full max-w-260 px-4 sm:px-6 lg:px-8">
				<div class="max-w-135">
					<h2
						class="font-display text-[32px] leading-[1.12] font-extrabold tracking-tight text-white sm:text-[38px]"
					>
						How Does Live Status Tracking Work?
					</h2>
					<p class="mt-3 text-[15px] leading-[1.6] text-slate-400">
						Preview how CareTrack filters and routes campus repair tickets across each lifecycle
						stage.
					</p>
				</div>

				<div
					class="mt-10 grid overflow-hidden rounded-[22px] border border-white/10 bg-[#121722] lg:grid-cols-12"
				>
					<!-- Left: Ticket + 3-Segment Progress Bar + Status Pills -->
					<div class="flex flex-col justify-between p-7 sm:p-10 lg:col-span-8">
						<div>
							<h3
								class="font-display text-[22px] leading-snug font-bold tracking-[-0.02em] text-white sm:text-[26px]"
							>
								{currentPreview.title}
							</h3>
							<p class="mt-2 text-sm text-slate-400">
								{currentPreview.location} ·
								<span class="font-mono tabular-nums">{currentPreview.ticketId}</span>
							</p>
						</div>

						<!-- 3-Segment Lifecycle Progress Bar -->
						<div class="my-9">
							<div class="grid grid-cols-3 gap-2">
								<div
									class={currentPreview.activeStep >= 1
										? 'h-1.5 rounded-full bg-upj-red transition-colors'
										: 'h-1.5 rounded-full bg-[#232B3B] transition-colors'}
								></div>
								<div
									class={currentPreview.activeStep >= 2
										? 'h-1.5 rounded-full bg-upj-blue transition-colors'
										: 'h-1.5 rounded-full bg-[#232B3B] transition-colors'}
								></div>
								<div
									class={currentPreview.activeStep >= 3
										? 'h-1.5 rounded-full bg-upj-green transition-colors'
										: 'h-1.5 rounded-full bg-[#232B3B] transition-colors'}
								></div>
							</div>
							<div class="mt-2.5 grid grid-cols-3 text-[11px] font-medium text-slate-300">
								<span class="text-left">Stage 1 - Open</span>
								<span class="text-center">Stage 2 - In Progress</span>
								<span class="text-right">Stage 3 - Resolved</span>
							</div>
						</div>

						<!-- Interactive Status Pills -->
						<div
							role="group"
							aria-label="Preview status lifecycle filter"
							class="flex flex-wrap items-center gap-2.5"
						>
							{#each PREVIEW_FILTERS as option (option.value)}
								<button
									type="button"
									aria-pressed={previewFilter === option.value}
									onclick={() => (previewFilter = option.value)}
									class={previewFilter === option.value
										? 'rounded-full bg-upj-blue px-5 py-2 text-xs font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
										: 'rounded-full border border-white/12 bg-[#1B2230] px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-[#232C3D] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'}
								>
									{option.label}
								</button>
							{/each}
						</div>
					</div>

					<!-- Right: Stage Details & Open Live Queue CTA -->
					<div
						class="flex flex-col justify-between border-t border-white/10 bg-[#171D2B] p-7 sm:p-9 lg:col-span-4 lg:border-t-0 lg:border-l"
					>
						<div>
							<p
								class="text-center font-display text-[26px] font-bold tracking-[-0.02em] text-white"
							>
								{currentPreview.stageHeading}
							</p>
							<dl class="mt-6 space-y-3.5 border-t border-white/10 pt-5 text-[13px]">
								<div class="flex items-center justify-between gap-3">
									<dt class="text-slate-400">Updated by</dt>
									<dd class="font-semibold text-white">{currentPreview.updatedBy}</dd>
								</div>
								<div class="flex items-center justify-between gap-3">
									<dt class="text-slate-400">Sync</dt>
									<dd class="font-semibold text-white">{currentPreview.sync}</dd>
								</div>
								<div class="flex items-center justify-between gap-3">
									<dt class="text-slate-400">Photo</dt>
									<dd class="font-semibold text-white">{currentPreview.photo}</dd>
								</div>
							</dl>
						</div>

						<div class="mt-6 border-t border-white/10 pt-6">
							<a
								href={resolve('/reports')}
								class="inline-flex h-11 w-full items-center justify-center rounded-full bg-upj-green px-5 text-sm font-semibold text-white transition hover:bg-upj-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-green"
							>
								Open Live Queue
							</a>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- 5. Why Use CareTrack? -->
		<section class="bg-white py-20 sm:py-24">
			<div class="mx-auto w-full max-w-260 px-4 sm:px-6 lg:px-8">
				<h2
					class="font-display text-[32px] leading-[1.12] font-extrabold tracking-tight text-obsidian sm:text-[38px]"
				>
					Why Use CareTrack?
				</h2>

				<div class="mt-10 grid gap-5 md:grid-cols-3">
					<!-- Feature Card 1: Photo proof included -->
					<div
						class="flex flex-col justify-between gap-7 rounded-[20px] border border-border-hairline bg-slate-50 p-5 sm:p-6"
					>
						<div>
							<h3 class="font-display text-[17px] font-bold tracking-[-0.015em] text-obsidian">
								Photo proof included
							</h3>
							<p class="mt-2 text-[13px] leading-[1.55] text-slate-body">
								Upload JPEG, PNG, or WebP evidence up to 5 MB with instant preview.
							</p>
						</div>

						<div
							class="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-[14px] border border-border-hairline bg-linear-to-b from-[#DCE3EC] via-[#EEF2F6] to-slate-50"
						>
							<svg
								viewBox="0 0 280 176"
								fill="none"
								xmlns="http://www.w3.org/2000/svg"
								aria-hidden="true"
								class="h-full w-full"
							>
								<path
									d="M0 36H280M0 78H280M0 120H280M70 0V176M140 0V176M210 0V176"
									stroke="#CBD5E1"
									stroke-width="1"
								/>
								<rect x="132" y="0" width="16" height="34" rx="2" fill="#475569" />
								<rect x="114" y="28" width="52" height="8" rx="3" fill="#334155" />
								<rect
									x="78"
									y="38"
									width="124"
									height="48"
									rx="10"
									fill="#FFFFFF"
									stroke="#94A3B8"
									stroke-width="1.5"
								/>
								<rect x="90" y="50" width="32" height="24" rx="6" fill="#1E293B" />
								<circle cx="106" cy="62" r="7" fill="#0082C5" fill-opacity="0.75" />
								<path
									d="M138 54H186M138 62H186M138 70H172"
									stroke="#CBD5E1"
									stroke-width="2.5"
									stroke-linecap="round"
								/>
								<circle cx="182" cy="70" r="3" fill="#EE3239" />
							</svg>

							<div
								class="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-sm"
							>
								<span class="text-xs font-semibold text-charcoal">room-201.jpg</span>
								<span class="font-mono text-[11px] font-bold text-upj-blue tabular-nums">
									1.4 MB
								</span>
							</div>
						</div>
					</div>

					<!-- Feature Card 2: Real-time updates -->
					<div
						class="flex flex-col justify-between gap-7 rounded-[20px] border border-border-hairline bg-slate-50 p-5 sm:p-6"
					>
						<div>
							<h3 class="font-display text-[17px] font-bold tracking-[-0.015em] text-obsidian">
								Real-time updates
							</h3>
							<p class="mt-2 text-[13px] leading-[1.55] text-slate-body">
								Live database sync pushes every status change immediately.
							</p>
						</div>

						<div
							class="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-[14px] border border-border-hairline bg-linear-to-br from-upj-green-soft via-[#F2FBF7] to-border-subtle"
						>
							<div class="w-[82%] space-y-2 pb-6">
								<div
									class="flex items-center justify-between rounded-xl border border-upj-green/20 bg-white px-3 py-2 shadow-2xs"
								>
									<span class="text-[11px] font-semibold text-charcoal">#12 · Room 201</span>
									<span
										class="rounded-full bg-upj-green-soft px-2 py-0.5 text-[10px] font-semibold text-upj-green"
									>
										Resolved
									</span>
								</div>
								<div
									class="flex items-center justify-between rounded-xl border border-border-hairline bg-white/90 px-3 py-2"
								>
									<span class="text-[11px] font-medium text-slate-body">#11 · Building A AC</span>
									<span
										class="rounded-full bg-upj-blue-soft px-2 py-0.5 text-[10px] font-semibold text-upj-blue"
									>
										In Progress
									</span>
								</div>
							</div>

							<span
								class="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-charcoal shadow-sm"
							>
								<span aria-hidden="true" class="h-2 w-2 rounded-full bg-upj-green"></span>
								Live
							</span>
						</div>
					</div>

					<!-- Feature Card 3: Fast filtering -->
					<div
						class="flex flex-col justify-between gap-7 rounded-[20px] border border-border-hairline bg-slate-50 p-5 sm:p-6"
					>
						<div>
							<h3 class="font-display text-[17px] font-bold tracking-[-0.015em] text-obsidian">
								Fast filtering
							</h3>
							<p class="mt-2 text-[13px] leading-[1.55] text-slate-body">
								Filter by status or search any room and building in seconds.
							</p>
						</div>

						<div
							class="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-[14px] border border-border-hairline bg-linear-to-br from-upj-blue-soft via-canvas to-border-subtle"
						>
							<div class="flex flex-wrap items-center justify-center gap-1.5 px-4 pb-6">
								<span
									class="rounded-full bg-charcoal px-3 py-1 text-[11px] font-semibold text-white"
								>
									All
								</span>
								<span
									class="rounded-full border border-border-hairline bg-white px-3 py-1 text-[11px] font-medium text-slate-body"
								>
									Open
								</span>
								<span
									class="rounded-full border border-border-hairline bg-white px-3 py-1 text-[11px] font-medium text-slate-body"
								>
									In Progress
								</span>
								<span
									class="rounded-full border border-border-hairline bg-white px-3 py-1 text-[11px] font-medium text-slate-body"
								>
									Resolved
								</span>
							</div>

							<div
								class="absolute inset-x-2.5 bottom-2.5 flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs text-slate-muted shadow-sm"
							>
								<HeroIcon name="magnifying-glass" class="h-3.5 w-3.5 shrink-0 text-slate-muted" />
								<span>Room 201...</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- 6. Facility Categories Band: What Can You Report? -->
		<section class="bg-canvas py-20 sm:py-24">
			<div class="mx-auto w-full max-w-195 px-4 text-center sm:px-6">
				<div class="flex items-center justify-center gap-3">
					<span
						class="flex h-11 w-11 items-center justify-center rounded-2xl border border-border-hairline bg-white text-upj-red shadow-2xs"
					>
						<HeroIcon name="video-camera" class="h-5 w-5" />
					</span>
					<span
						class="flex h-11 w-11 items-center justify-center rounded-2xl border border-border-hairline bg-white text-upj-blue shadow-2xs"
					>
						<HeroIcon name="snowflake" class="h-5 w-5" />
					</span>
					<span
						class="flex h-11 w-11 items-center justify-center rounded-2xl border border-border-hairline bg-white text-upj-green shadow-2xs"
					>
						<HeroIcon name="light-bulb" class="h-5 w-5" />
					</span>
					<span
						class="flex h-11 w-11 items-center justify-center rounded-2xl border border-border-hairline bg-white text-charcoal shadow-2xs"
					>
						<HeroIcon name="academic-cap" class="h-5 w-5" />
					</span>
				</div>

				<h2
					class="mt-6 font-display text-[32px] leading-[1.15] font-extrabold tracking-tight text-obsidian sm:text-[38px]"
				>
					What Can You Report?
				</h2>

				<div class="mt-7 flex flex-wrap items-center justify-center gap-3">
					{#each FACILITY_CATEGORIES as category (category.label)}
						<span
							class="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white px-4 py-2 text-[13px] font-semibold text-charcoal shadow-2xs"
						>
							<HeroIcon name={category.icon} class={`h-4 w-4 shrink-0 ${category.color}`} />
							<span>{category.label}</span>
						</span>
					{/each}
				</div>
			</div>
		</section>

		<!-- 7. Second Dark Split Band — Full-Bleed Obsidian (#0B0E14) -->
		<section class="bg-obsidian py-20 text-white sm:py-24">
			<div class="mx-auto w-full max-w-260 px-4 sm:px-6 lg:px-8">
				<div class="grid items-center gap-12 lg:grid-cols-12">
					<!-- Left Column -->
					<div class="lg:col-span-6">
						<h2
							class="font-display text-[32px] leading-[1.12] font-extrabold tracking-tight text-white sm:text-[38px]"
						>
							CareTrack works everywhere you are, Desktop or Phone.
						</h2>
						<p class="mt-4 max-w-115 text-[15px] leading-[1.6] text-slate-400">
							No app store download needed. Open the responsive web dashboard directly from any
							browser to submit photos on the spot or manage campus queues.
						</p>

						<div
							class="mt-8 inline-flex w-full max-w-95 items-center gap-4 rounded-2xl border border-white/10 bg-[#121722] p-4"
						>
							<span
								class="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white text-obsidian"
							>
								<HeroIcon name="qr-code" class="h-10 w-10" />
							</span>
							<div>
								<p class="font-display text-sm font-bold text-white">Quick Mobile Web Access</p>
								<p class="mt-1 text-xs text-slate-400">Scan from any UPJ campus classroom</p>
							</div>
						</div>
					</div>

					<!-- Right Column: Overlapping Tilted Dual Device Cards + Live Sync Ready Pill -->
					<div class="flex flex-col items-center lg:col-span-6 lg:items-end">
						<div class="flex items-start justify-center py-2">
							<!-- Back Left Card: CareTrack Queue -->
							<div
								class="w-49 -rotate-3 rounded-[22px] border-6 border-[#1E2536] bg-white p-3.5 text-charcoal shadow-2xl sm:w-54.5 sm:p-4"
							>
								<div class="flex items-center justify-between gap-2">
									<span class="font-display text-xs font-bold text-charcoal">CareTrack</span>
									<span
										class="rounded-full bg-upj-green-soft px-2 py-0.5 text-[10px] font-semibold text-upj-green"
									>
										Live
									</span>
								</div>

								<div class="mt-3 grid grid-cols-2 gap-2">
									<div class="rounded-xl border border-border-hairline bg-slate-50 p-2.5">
										<p class="text-[10px] text-slate-muted">Total</p>
										<p
											class="mt-0.5 font-display text-lg font-extrabold text-charcoal tabular-nums"
										>
											10
										</p>
									</div>
									<div class="rounded-xl border border-border-hairline bg-slate-50 p-2.5">
										<p class="text-[10px] text-slate-muted">Open</p>
										<p class="mt-0.5 font-display text-lg font-extrabold text-upj-red tabular-nums">
											05
										</p>
									</div>
								</div>

								<div class="mt-2.5 rounded-xl border border-border-hairline bg-slate-50 p-2.5">
									<p class="truncate text-[11px] font-bold text-charcoal">#12 Broken projector</p>
									<p class="mt-0.5 text-[10px] text-slate-muted">Engineering Bldg</p>
								</div>
							</div>

							<!-- Front Right Card: Submit a Report -->
							<div
								class="relative z-10 mt-4 -ml-5 w-51.5 rotate-3 rounded-3xl border-6 border-[#1E2536] bg-white p-3.5 text-charcoal shadow-2xl sm:-ml-7 sm:w-58.5 sm:p-4"
							>
								<p class="font-display text-xs font-bold text-charcoal">Submit a Report</p>

								<div class="mt-3 space-y-2.5">
									<div
										class="rounded-xl border border-border-hairline bg-slate-50 px-3 py-2 text-[11px] font-medium text-charcoal"
									>
										Broken projector
									</div>

									<div
										class="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2"
									>
										<span
											class="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-border-subtle text-slate-body"
										>
											<HeroIcon name="camera" class="h-4 w-4" />
										</span>
										<span class="truncate text-[11px] font-medium text-charcoal">
											room-201.jpg
										</span>
									</div>

									<div
										class="rounded-full bg-upj-blue py-2 text-center text-[11px] font-semibold text-white"
									>
										Submit report
									</div>
								</div>
							</div>
						</div>

						<div class="mt-6 flex justify-end sm:pr-4">
							<span
								class="inline-flex items-center gap-2 rounded-full bg-upj-green px-4 py-1.5 text-xs font-semibold text-white shadow-md"
							>
								<span aria-hidden="true" class="h-1.5 w-1.5 rounded-full bg-white"></span>
								Live Sync Ready
							</span>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- 8. Guides & Resources — 3-Column Card Grid -->
		<section class="bg-white py-20 sm:py-24">
			<div class="mx-auto w-full max-w-260 px-4 sm:px-6 lg:px-8">
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h2
						class="font-display text-[32px] leading-[1.15] font-extrabold tracking-tight text-obsidian sm:text-[36px]"
					>
						Guides &amp; Resources
					</h2>

					<!-- External project documentation URL; not an internal SvelteKit route. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={DOCS_URL}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-charcoal transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						View Docs
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</div>

				<div class="mt-10 grid gap-6 md:grid-cols-3">
					<!-- Guide Card 1 -->
					<button
						type="button"
						aria-haspopup="dialog"
						aria-label="Read Photo Evidence Guide: How to capture clear damage photos for faster facility triage"
						onclick={() => openGuide('photo-guide')}
						class="group flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-border-hairline bg-white text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						<div
							class="flex h-45 w-full items-center justify-center overflow-hidden border-b border-border-hairline bg-linear-to-b from-[#DCE3EC] via-[#EEF2F6] to-slate-50"
						>
							<svg
								viewBox="0 0 280 180"
								fill="none"
								xmlns="http://www.w3.org/2000/svg"
								aria-hidden="true"
								class="h-full w-full transition duration-300 group-hover:scale-[1.03]"
							>
								<path
									d="M0 36H280M0 80H280M0 124H280M70 0V180M140 0V180M210 0V180"
									stroke="#CBD5E1"
									stroke-width="1"
								/>
								<rect x="132" y="0" width="16" height="44" rx="2" fill="#475569" />
								<rect x="114" y="38" width="52" height="8" rx="3" fill="#334155" />
								<rect
									x="74"
									y="48"
									width="132"
									height="52"
									rx="10"
									fill="#FFFFFF"
									stroke="#94A3B8"
									stroke-width="1.5"
								/>
								<rect x="86" y="61" width="34" height="26" rx="6" fill="#1E293B" />
								<circle cx="103" cy="74" r="7.5" fill="#0082C5" fill-opacity="0.75" />
								<path
									d="M136 66H188M136 74H188M136 82H172"
									stroke="#CBD5E1"
									stroke-width="2.5"
									stroke-linecap="round"
								/>
								<circle cx="184" cy="82" r="3" fill="#EE3239" />
							</svg>
						</div>
						<div class="p-5">
							<span
								class="block font-display text-[15px] leading-[1.45] font-bold text-obsidian transition group-hover:text-upj-blue"
							>
								How to capture clear damage photos for faster facility triage
							</span>
						</div>
					</button>

					<!-- Guide Card 2 -->
					<button
						type="button"
						aria-haspopup="dialog"
						aria-label="Read Status Lifecycle Rules: Understanding Open, In Progress, and Resolved status rules"
						onclick={() => openGuide('status-lifecycle')}
						class="group flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-border-hairline bg-white text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						<div
							class="flex h-45 w-full items-center justify-center overflow-hidden border-b border-border-hairline bg-linear-to-br from-upj-blue-soft via-[#F4FAFE] to-border-subtle p-6"
						>
							<div
								class="w-full max-w-52.5 space-y-2.5 rounded-2xl border border-upj-blue/15 bg-white p-4 shadow-sm transition duration-300 group-hover:scale-[1.03]"
							>
								<div class="flex items-center justify-between text-[11px]">
									<span class="font-semibold text-charcoal">Status Flow</span>
									<HeroIcon name="clock" class="h-4 w-4 text-upj-blue" />
								</div>
								<div class="flex items-center gap-1.5">
									<span
										class="rounded-full bg-upj-red-soft px-2 py-0.5 text-[10px] font-semibold text-upj-red"
									>
										Open
									</span>
									<span class="text-slate-400">→</span>
									<span
										class="rounded-full bg-upj-blue-soft px-2 py-0.5 text-[10px] font-semibold text-upj-blue"
									>
										Progress
									</span>
									<span class="text-slate-400">→</span>
									<span
										class="rounded-full bg-upj-green-soft px-2 py-0.5 text-[10px] font-semibold text-upj-green"
									>
										Done
									</span>
								</div>
							</div>
						</div>
						<div class="p-5">
							<span
								class="block font-display text-[15px] leading-[1.45] font-bold text-obsidian transition group-hover:text-upj-blue"
							>
								Understanding Open, In Progress, and Resolved status rules
							</span>
						</div>
					</button>

					<!-- Guide Card 3 -->
					<button
						type="button"
						aria-haspopup="dialog"
						aria-label="Read Roles and Permissions: Inside CareTrack Reporter vs. Operator permissions and live sync"
						onclick={() => openGuide('roles-permissions')}
						class="group flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-border-hairline bg-white text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						<div
							class="flex h-45 w-full items-center justify-center overflow-hidden border-b border-border-hairline bg-linear-to-br from-upj-green-soft via-[#F4FBF8] to-border-subtle p-6"
						>
							<div
								class="w-full max-w-52.5 space-y-2.5 rounded-2xl border border-upj-green/15 bg-white p-4 shadow-sm transition duration-300 group-hover:scale-[1.03]"
							>
								<div class="flex items-center justify-between text-[11px]">
									<span class="font-semibold text-charcoal">RBAC &amp; Realtime</span>
									<HeroIcon name="check-circle" class="h-4 w-4 text-upj-green" />
								</div>
								<div class="flex items-center gap-2">
									<span
										class="rounded-full bg-upj-blue-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-upj-blue-dark"
									>
										reporter
									</span>
									<span
										class="rounded-full bg-upj-green-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-upj-green"
									>
										operator
									</span>
								</div>
							</div>
						</div>
						<div class="p-5">
							<span
								class="block font-display text-[15px] leading-[1.45] font-bold text-obsidian transition group-hover:text-upj-blue"
							>
								Inside CareTrack: Reporter vs. Operator permissions and live sync
							</span>
						</div>
					</button>
				</div>
			</div>
		</section>
	</main>

	{#if activeGuide}
		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby="guide-modal-title"
			tabindex="-1"
			onclick={handleGuideBackdropClick}
			onkeydown={handleWindowKeydown}
			class="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-xs sm:p-6"
		>
			<div
				class="max-h-[90vh] w-full max-w-130 overflow-y-auto rounded-3xl border border-border-hairline bg-white p-6 shadow-2xl sm:p-7"
			>
				<div class="flex items-start justify-between gap-4">
					<span
						class={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${activeGuide.pillClasses}`}
					>
						<HeroIcon name={activeGuide.icon} class="h-4 w-4 shrink-0" />
						<span>{activeGuide.category}</span>
					</span>

					<button
						bind:this={guideCloseButtonEl}
						type="button"
						onclick={closeGuide}
						aria-label="Close guide dialog"
						class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-muted transition hover:bg-surface-hover hover:text-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						<HeroIcon name="x-mark" class="h-5 w-5" />
					</button>
				</div>

				<h3
					id="guide-modal-title"
					class="mt-4 font-display text-xl leading-snug font-bold tracking-[-0.02em] text-charcoal"
				>
					{activeGuide.title}
				</h3>

				<ul class="mt-5 space-y-3">
					{#each activeGuide.bullets as bullet (bullet)}
						<li class="flex items-start gap-2.5 text-sm leading-relaxed text-slate-body">
							<HeroIcon
								name="check-circle"
								class={`mt-0.5 h-4 w-4 shrink-0 ${activeGuide.bulletIconClass}`}
							/>
							<span>{bullet}</span>
						</li>
					{/each}
				</ul>

				<div
					class="mt-7 flex flex-wrap items-center justify-end gap-2.5 border-t border-border-hairline pt-5"
				>
					<button
						type="button"
						onclick={closeGuide}
						class="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-charcoal transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						Close
					</button>
					<a
						href={resolve(activeGuide.ctaHref)}
						class={`inline-flex h-10 items-center justify-center rounded-full px-5 text-sm font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 ${activeGuide.ctaClasses}`}
					>
						{activeGuide.ctaLabel}
					</a>
				</div>
			</div>
		</div>
	{/if}

	<!-- 9. Subtle Footnote & Clean Multi-Column Footer -->
	<footer class="border-t border-border-hairline bg-white">
		<div class="mx-auto w-full max-w-260 px-4 pt-12 pb-10 sm:px-6 lg:px-8">
			<div class="grid gap-10 sm:grid-cols-3">
				<div>
					<a
						href={resolve('/')}
						class="inline-flex rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue"
					>
						<CareTrackLogo id="footer-logo" size="md" />
					</a>
					<p class="mt-3 text-[13px] text-slate-body">Campus Facility Care</p>
				</div>

				<div>
					<h2 class="font-display text-[13px] font-bold text-obsidian">Platform</h2>
					<ul class="mt-3.5 space-y-2.5 text-[13px]">
						<li>
							<a href={resolve('/reports')} class="text-slate-body transition hover:text-charcoal">
								Live Reports
							</a>
						</li>
						<li>
							<a
								href={resolve('/reports?new=1')}
								class="text-slate-body transition hover:text-charcoal"
							>
								Report a Facility
							</a>
						</li>
					</ul>
				</div>

				<div>
					<h2 class="font-display text-[13px] font-bold text-obsidian">Account</h2>
					<ul class="mt-3.5 space-y-2.5 text-[13px]">
						<li>
							<a
								href={resolve('/auth/login')}
								class="text-slate-body transition hover:text-charcoal"
							>
								Sign in
							</a>
						</li>
						<li>
							<a
								href={resolve('/auth/register')}
								class="text-slate-body transition hover:text-charcoal"
							>
								Register
							</a>
						</li>
						<li>
							<!-- External project documentation URL; not an internal SvelteKit route. -->
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href="https://github.com/felfeit/caretrack-komweb/tree/main/documents"
								target="_blank"
								rel="noopener noreferrer"
								class="text-slate-body transition hover:text-charcoal"
							>
								Documentation
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</li>
					</ul>
				</div>
			</div>

			<div
				class="mt-12 border-t border-border-hairline pt-7 text-center text-xs font-semibold text-slate-800"
			>
				© 2026 CareTrack · Universitas Pembangunan Jaya Facility Operations
			</div>
		</div>
	</footer>
</div>
