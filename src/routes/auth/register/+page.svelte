<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import HeroIcon from '#lib/components/HeroIcon.svelte';

	/**
	 * @type {{
	 *   data: import('./$types').PageData;
	 *   form: import('./$types').ActionData;
	 * }}
	 */
	let { data, form } = $props();

	let loginHref = $derived(
		data.next && data.next !== '/reports'
			? `${resolve('/auth/login')}?next=${encodeURIComponent(data.next)}`
			: resolve('/auth/login')
	);

	let submitting = $state(false);

	let fieldErrors = $derived.by(() => {
		/** @type {Record<string, string>} */
		const map = {};
		const fields = form?.error?.fields ?? [];
		for (const item of fields) {
			if (!map[item.field]) {
				map[item.field] = item.message;
			}
		}
		return map;
	});
</script>

<svelte:head>
	<title>Create account - CareTrack</title>
</svelte:head>

<section
	aria-labelledby="register-heading"
	class="w-full max-w-110 overflow-hidden rounded-3xl border border-border-hairline bg-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)]"
>
	<div
		aria-hidden="true"
		class="h-1 w-full bg-linear-to-r from-upj-green via-upj-blue to-upj-red"
	></div>

	<div class="p-7 sm:p-9">
		<div>
			<h1
				id="register-heading"
				class="font-display text-[26px] leading-[1.2] font-bold tracking-[-0.02em] text-obsidian"
			>
				Create account
			</h1>
			<p class="mt-2 text-sm leading-[1.55] text-slate-muted">
				Register as a campus reporter to submit and track facility damage reports.
			</p>
		</div>

		{#if form?.success}
			<div
				role="status"
				class="mt-5 rounded-xl border border-upj-green/25 bg-upj-green-soft px-4 py-3.5 text-xs text-upj-green-dark"
			>
				<p class="font-semibold">{form.message}</p>
				<p class="mt-2">
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<a href={loginHref} class="font-semibold underline hover:text-upj-green">
						Go to sign in
					</a>
				</p>
			</div>
		{/if}

		{#if form?.error && (!form.error.fields || form.error.fields.length === 0)}
			<div
				role="alert"
				class="mt-5 flex items-start gap-2.5 rounded-xl border border-upj-red/25 bg-upj-red-soft px-3.5 py-3 text-xs font-medium text-upj-red-dark"
			>
				<HeroIcon name="exclamation-circle" class="mt-0.5 h-4 w-4 shrink-0 text-upj-red" />
				<span>{form.error.message}</span>
			</div>
		{/if}

		<form
			method="POST"
			{@attach enhance(() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			})}
			class="mt-6 space-y-5"
			novalidate
		>
			<input type="hidden" name="next" value={data.next} />

			<div>
				<label for="email" class="block text-[13px] font-semibold text-charcoal">Email</label>
				<div class="relative mt-1.5">
					<span
						class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-muted"
					>
						<HeroIcon name="envelope" class="h-4 w-4" />
					</span>
					<input
						id="email"
						name="email"
						type="email"
						autocomplete="email"
						required
						value={form?.email ?? ''}
						aria-invalid={fieldErrors.email ? 'true' : undefined}
						aria-describedby={fieldErrors.email ? 'email-error' : undefined}
						class={fieldErrors.email
							? 'block h-11 w-full rounded-xl border border-upj-red bg-white pr-3.5 pl-10 text-sm text-charcoal transition placeholder:text-slate-400 focus:border-upj-red focus:ring-2 focus:ring-upj-red/20 focus:outline-none'
							: 'block h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-charcoal transition placeholder:text-slate-400 focus:border-upj-blue focus:ring-2 focus:ring-upj-blue/20 focus:outline-none'}
						placeholder="you@campus.edu"
					/>
				</div>
				{#if fieldErrors.email}
					<p id="email-error" class="mt-1.5 text-xs font-medium text-upj-red-dark">
						{fieldErrors.email}
					</p>
				{/if}
			</div>

			<div>
				<label for="password" class="block text-[13px] font-semibold text-charcoal">
					Password
				</label>
				<div class="relative mt-1.5">
					<span
						class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-muted"
					>
						<HeroIcon name="lock-closed" class="h-4 w-4" />
					</span>
					<input
						id="password"
						name="password"
						type="password"
						autocomplete="new-password"
						required
						minlength="6"
						aria-invalid={fieldErrors.password ? 'true' : undefined}
						aria-describedby={fieldErrors.password ? 'password-error' : 'password-hint'}
						class={fieldErrors.password
							? 'block h-11 w-full rounded-xl border border-upj-red bg-white pr-3.5 pl-10 text-sm text-charcoal transition placeholder:text-slate-400 focus:border-upj-red focus:ring-2 focus:ring-upj-red/20 focus:outline-none'
							: 'block h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-charcoal transition placeholder:text-slate-400 focus:border-upj-blue focus:ring-2 focus:ring-upj-blue/20 focus:outline-none'}
						placeholder="At least 6 characters"
					/>
				</div>
				{#if fieldErrors.password}
					<p id="password-error" class="mt-1.5 text-xs font-medium text-upj-red-dark">
						{fieldErrors.password}
					</p>
				{:else}
					<p id="password-hint" class="mt-2 text-xs text-slate-muted">
						Must be at least 6 characters.
					</p>
				{/if}
			</div>

			<div class="pt-1">
				<button
					type="submit"
					disabled={submitting}
					class="inline-flex h-12 w-full items-center justify-center rounded-full bg-upj-blue px-6 text-sm font-semibold text-white transition hover:bg-upj-blue-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-upj-blue disabled:cursor-not-allowed disabled:opacity-60"
				>
					{submitting ? 'Creating account...' : 'Create Account'}
				</button>
			</div>
		</form>

		<p class="mt-6 text-center text-[13px] text-slate-muted">
			Already have an account?
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={loginHref}
				class="ml-1 font-semibold text-upj-blue hover:text-upj-blue-dark hover:underline"
			>
				Sign in
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</p>
	</div>
</section>
