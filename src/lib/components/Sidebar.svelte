<script>
	import { resolve } from '$app/paths';
	import CareTrackLogo from '#lib/components/CareTrackLogo.svelte';
	import HeroIcon from '#lib/components/HeroIcon.svelte';

	/**
	 * @typedef {import('#lib/realtime/reports.js').StatusFilterValue} StatusFilterValue
	 */

	/**
	 * @type {{
	 *   user: import('@supabase/supabase-js').User | null;
	 *   role: 'reporter' | 'operator' | null;
	 *   activeFilter: StatusFilterValue;
	 *   loading?: boolean;
	 *   mobileOpen?: boolean;
	 *   onSelectFilter: (filter: StatusFilterValue) => void;
	 *   onCloseMobile?: () => void;
	 * }}
	 */
	let {
		user,
		role,
		activeFilter,
		loading = false,
		mobileOpen = false,
		onSelectFilter,
		onCloseMobile
	} = $props();

	/**
	 * @type {ReadonlyArray<{
	 *   value: StatusFilterValue;
	 *   label: string;
	 *   icon: 'squares-2x2' | 'exclamation-circle' | 'clock' | 'check-circle';
	 * }>}
	 */
	const NAV_ITEMS = [
		{ value: 'all', label: 'All Reports', icon: 'squares-2x2' },
		{ value: 'open', label: 'Open', icon: 'exclamation-circle' },
		{ value: 'in_progress', label: 'In Progress', icon: 'clock' },
		{ value: 'resolved', label: 'Resolved', icon: 'check-circle' }
	];

	let initials = $derived.by(() => {
		const email = user?.email ?? '';
		const local = email.split('@')[0] ?? '';
		const parts = local.split(/[._-]+/).filter(Boolean);
		if (parts.length >= 2) {
			return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
		}
		return (local.slice(0, 2) || 'CT').toUpperCase();
	});

	let roleLabel = $derived(role === 'operator' ? 'Operator' : 'Reporter');

	/**
	 * @param {StatusFilterValue} filter
	 */
	function handleNavClick(filter) {
		onSelectFilter(filter);
		onCloseMobile?.();
	}

	/**
	 * @param {KeyboardEvent} event
	 */
	function handleKeydown(event) {
		if (mobileOpen && event.key === 'Escape') {
			onCloseMobile?.();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#snippet sidebarContent(/** @type {string} */ logoId, /** @type {boolean} */ showClose)}
	<div class="flex h-full flex-col justify-between bg-white px-4 py-6">
		<div class="space-y-7">
			<div class="flex items-center justify-between gap-2 px-1">
				<a
					href={resolve('/')}
					onclick={() => onCloseMobile?.()}
					class="inline-flex rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]"
				>
					<CareTrackLogo id={logoId} size="sm" />
				</a>

				{#if showClose}
					<button
						type="button"
						onclick={() => onCloseMobile?.()}
						aria-label="Close navigation menu"
						class="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]"
					>
						<HeroIcon name="x-mark" class="h-5 w-5" />
					</button>
				{/if}
			</div>

			<nav aria-label="Report status views" class="space-y-1.5">
				{#each NAV_ITEMS as item (item.value)}
					<button
						type="button"
						aria-current={activeFilter === item.value ? 'page' : undefined}
						disabled={loading && activeFilter === item.value}
						onclick={() => handleNavClick(item.value)}
						class={activeFilter === item.value
							? 'flex w-full items-center gap-3 rounded-full bg-gradient-to-r from-[#0077B6] to-[#0082C5] px-4 py-2.5 text-left text-[13.5px] font-semibold text-white shadow-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]'
							: 'flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-left text-[13.5px] font-medium text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]'}
					>
						<HeroIcon
							name={item.icon}
							class={activeFilter === item.value
								? 'h-[18px] w-[18px] shrink-0 text-white'
								: 'h-[18px] w-[18px] shrink-0 text-[#64748B]'}
						/>
						<span>{item.label}</span>
					</button>
				{/each}
			</nav>
		</div>

		<div class="pt-6">
			{#if user}
				<div class="rounded-2xl border border-[#E6EAF2] bg-[#F8FAFC] p-3.5">
					<div class="flex items-center gap-3">
						<div
							aria-hidden="true"
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B1221] font-display text-xs font-bold tracking-tight text-white"
						>
							{initials}
						</div>
						<div class="min-w-0 flex-1">
							<span
								class={role === 'operator'
									? 'inline-flex items-center rounded-full bg-[#EBF7FD] px-2 py-0.5 text-[10.5px] font-semibold text-[#006BA3]'
									: 'inline-flex items-center rounded-full bg-[#E2E8F0] px-2 py-0.5 text-[10.5px] font-semibold text-[#334155]'}
							>
								{roleLabel}
							</span>
							<p class="mt-0.5 truncate text-[12px] font-medium text-[#475569]" title={user.email}>
								{user.email}
							</p>
						</div>
					</div>

					<form method="POST" action={resolve('/auth/logout')} class="mt-3">
						<button
							type="submit"
							class="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#EE3239] px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:bg-[#C81E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE3239]"
						>
							<HeroIcon name="arrow-right-on-rectangle" class="h-4 w-4 text-white" />
							<span>Log out</span>
						</button>
					</form>
				</div>
			{:else}
				<div class="space-y-2.5 border-t border-[#E6EAF2] pt-5">
					<a
						href={resolve('/auth/login')}
						class="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#008854] px-4 text-[13.5px] font-semibold text-white transition hover:bg-[#006E44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008854]"
					>
						Sign in
					</a>
					<a
						href={resolve('/auth/register')}
						class="inline-flex h-10 w-full items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-4 text-[13.5px] font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]"
					>
						Register
					</a>
				</div>
			{/if}
		</div>
	</div>
{/snippet}

<!-- Desktop fixed left rail -->
<aside
	aria-label="Dashboard sidebar"
	class="hidden w-[236px] shrink-0 border-r border-[#E6EAF2] bg-white lg:sticky lg:top-0 lg:block lg:h-screen"
>
	{@render sidebarContent('sidebar-desktop-logo', false)}
</aside>

<!-- Mobile slide-over drawer -->
{#if mobileOpen}
	<div
		class="fixed inset-0 z-50 flex lg:hidden"
		role="dialog"
		aria-modal="true"
		aria-label="Navigation menu"
	>
		<button
			type="button"
			aria-label="Close navigation menu"
			onclick={() => onCloseMobile?.()}
			class="fixed inset-0 bg-[#0B0E14]/55 backdrop-blur-xs"
		></button>
		<div
			class="relative z-10 h-full w-[264px] max-w-[82vw] border-r border-[#E6EAF2] bg-white shadow-2xl"
		>
			{@render sidebarContent('sidebar-mobile-logo', true)}
		</div>
	</div>
{/if}
