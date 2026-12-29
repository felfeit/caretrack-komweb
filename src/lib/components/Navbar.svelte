<script>
	import { resolve } from '$app/paths';

	/**
	 * @type {{
	 *   user: import('@supabase/supabase-js').User | null;
	 *   role: 'reporter' | 'operator' | null;
	 * }}
	 */
	let { user, role } = $props();

	let resolvedRole = $derived(role === 'operator' ? 'operator' : 'reporter');
</script>

<header class="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-xs">
	<nav
		aria-label="Primary navigation"
		class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8"
	>
		<div class="flex items-center gap-4">
			<a
				href={resolve('/')}
				class="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
			>
				<span
					aria-hidden="true"
					class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold tracking-wider text-white shadow-xs"
				>
					CT
				</span>
				<span>CARETRACK</span>
			</a>
			<a
				href={resolve('/reports')}
				class="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
			>
				Live Reports
			</a>
		</div>

		<div class="flex flex-wrap items-center gap-2 sm:gap-3">
			{#if user}
				<span
					class="max-w-40 truncate text-sm font-medium text-slate-700 sm:max-w-xs"
					title={user.email ?? ''}
				>
					{user.email ?? 'Signed-in user'}
				</span>
				<span
					class={resolvedRole === 'operator'
						? 'inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800'
						: 'inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-800'}
				>
					<span
						aria-hidden="true"
						class={resolvedRole === 'operator'
							? 'h-1.5 w-1.5 rounded-full bg-emerald-500'
							: 'h-1.5 w-1.5 rounded-full bg-indigo-500'}
					></span>
					<span>{resolvedRole}</span>
				</span>
				<form method="POST" action={resolve('/auth/logout')}>
					<button
						type="submit"
						class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
					>
						Log out
					</button>
				</form>
			{:else}
				<a
					href={resolve('/auth/login')}
					class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
				>
					Sign in
				</a>
				<a
					href={resolve('/auth/register')}
					class="rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
				>
					Register
				</a>
			{/if}
		</div>
	</nav>
</header>
