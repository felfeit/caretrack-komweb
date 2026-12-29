<script>
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import './layout.css';
	import CareTrackLogo from '#lib/components/CareTrackLogo.svelte';
	import Navbar from '#lib/components/Navbar.svelte';

	/**
	 * @type {{
	 *   data: import('./$types').LayoutData;
	 *   children: import('svelte').Snippet;
	 * }}
	 */
	let { data, children } = $props();

	let isLandingPage = $derived(page.url.pathname === '/');
	let isAuthPage = $derived(page.url.pathname.startsWith('/auth/'));
	let isReportsPage = $derived(
		page.url.pathname === '/reports' || page.url.pathname.startsWith('/reports/')
	);

	$effect(() => {
		const supabase = data.supabase;
		if (!supabase) return;

		const {
			data: { subscription }
		} = supabase.auth.onAuthStateChange((_event, newSession) => {
			if (newSession?.expires_at !== data.session?.expires_at) {
				invalidate('supabase:auth');
			}
		});

		return () => {
			subscription.unsubscribe();
		};
	});
</script>

<svelte:head>
	<title>CareTrack - Campus Facility Damage Reporting</title>
</svelte:head>

{#if isLandingPage || isReportsPage}
	{@render children()}
{:else if isAuthPage}
	<div class="flex min-h-screen flex-col bg-[#F4F6FA] text-[#0F172A]">
		<a
			href="#auth-main"
			class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#0F172A] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
		>
			Skip to main content
		</a>

		<header class="sticky top-0 z-30 border-b border-[#E6EAF2] bg-white">
			<nav
				aria-label="Authentication navigation"
				class="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
			>
				<a
					href={resolve('/')}
					class="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]"
				>
					<CareTrackLogo id="auth-nav-logo" size="md" />
				</a>

				<div class="flex items-center gap-2.5 sm:gap-3">
					<a
						href={resolve('/auth/login')}
						aria-current={page.url.pathname === '/auth/login' ? 'page' : undefined}
						class="inline-flex h-10 items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5] sm:px-5"
					>
						Sign in
					</a>
					<a
						href={resolve('/reports?new=1')}
						class="inline-flex h-10 items-center justify-center rounded-full bg-[#008854] px-4 text-sm font-semibold text-white transition hover:bg-[#006E44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008854] sm:px-5"
					>
						Report Now
					</a>
				</div>
			</nav>
		</header>

		<main
			id="auth-main"
			class="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16"
		>
			{@render children()}
		</main>
	</div>
{:else}
	<div class="flex min-h-screen flex-col bg-slate-50 text-slate-900">
		<a
			href="#main-content"
			class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
		>
			Skip to main content
		</a>

		<Navbar user={data.user} role={data.role} />

		<main
			id="main-content"
			class="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
		>
			{@render children()}
		</main>

		<footer class="border-t border-slate-200 bg-white">
			<div
				class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8"
			>
				<p class="font-medium text-slate-600">CareTrack</p>
				<p>Campus Facility Damage Reporting &amp; Live Repair Tracking</p>
			</div>
		</footer>
	</div>
{/if}
