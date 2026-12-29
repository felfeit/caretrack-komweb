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

	let registerHref = $derived(
		data.next && data.next !== '/reports'
			? `${resolve('/auth/register')}?next=${encodeURIComponent(data.next)}`
			: resolve('/auth/register')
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
	<title>Sign in - CareTrack</title>
</svelte:head>

<section
	aria-labelledby="signin-heading"
	class="w-full max-w-[440px] overflow-hidden rounded-[24px] border border-[#E6EAF2] bg-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)]"
>
	<div
		aria-hidden="true"
		class="h-1 w-full bg-gradient-to-r from-[#008854] via-[#0082C5] to-[#EE3239]"
	></div>

	<div class="p-7 sm:p-9">
		<div>
			<h1
				id="signin-heading"
				class="font-display text-[26px] leading-[1.2] font-bold tracking-[-0.02em] text-[#0B0E14]"
			>
				Sign in
			</h1>
			<p class="mt-2 text-[14px] leading-[1.55] text-[#64748B]">
				Sign in with your campus account to submit reports or manage repair status.
			</p>
		</div>

		{#if form?.error && (!form.error.fields || form.error.fields.length === 0)}
			<div
				role="alert"
				class="mt-5 flex items-start gap-2.5 rounded-xl border border-[#EE3239]/25 bg-[#FEF0F1] px-3.5 py-3 text-xs font-medium text-[#C81E25]"
			>
				<HeroIcon name="exclamation-circle" class="mt-0.5 h-4 w-4 shrink-0 text-[#EE3239]" />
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
				<label for="email" class="block text-[13px] font-semibold text-[#0F172A]">Email</label>
				<div class="relative mt-1.5">
					<span
						class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#64748B]"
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
							? 'block h-11 w-full rounded-xl border border-[#EE3239] bg-white pr-3.5 pl-10 text-sm text-[#0F172A] transition placeholder:text-[#94A3B8] focus:border-[#EE3239] focus:ring-2 focus:ring-[#EE3239]/20 focus:outline-none'
							: 'block h-11 w-full rounded-xl border border-[#CBD5E1] bg-white pr-3.5 pl-10 text-sm text-[#0F172A] transition placeholder:text-[#94A3B8] focus:border-[#0082C5] focus:ring-2 focus:ring-[#0082C5]/20 focus:outline-none'}
						placeholder="you@campus.edu"
					/>
				</div>
				{#if fieldErrors.email}
					<p id="email-error" class="mt-1.5 text-xs font-medium text-[#C81E25]">
						{fieldErrors.email}
					</p>
				{/if}
			</div>

			<div>
				<label for="password" class="block text-[13px] font-semibold text-[#0F172A]">
					Password
				</label>
				<div class="relative mt-1.5">
					<span
						class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#64748B]"
					>
						<HeroIcon name="lock-closed" class="h-4 w-4" />
					</span>
					<input
						id="password"
						name="password"
						type="password"
						autocomplete="current-password"
						required
						aria-invalid={fieldErrors.password ? 'true' : undefined}
						aria-describedby={fieldErrors.password ? 'password-error' : undefined}
						class={fieldErrors.password
							? 'block h-11 w-full rounded-xl border border-[#EE3239] bg-white pr-3.5 pl-10 text-sm text-[#0F172A] transition placeholder:text-[#94A3B8] focus:border-[#EE3239] focus:ring-2 focus:ring-[#EE3239]/20 focus:outline-none'
							: 'block h-11 w-full rounded-xl border border-[#CBD5E1] bg-white pr-3.5 pl-10 text-sm text-[#0F172A] transition placeholder:text-[#94A3B8] focus:border-[#0082C5] focus:ring-2 focus:ring-[#0082C5]/20 focus:outline-none'}
						placeholder="Your password"
					/>
				</div>
				{#if fieldErrors.password}
					<p id="password-error" class="mt-1.5 text-xs font-medium text-[#C81E25]">
						{fieldErrors.password}
					</p>
				{/if}
			</div>

			<div class="pt-1">
				<button
					type="submit"
					disabled={submitting}
					class="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0082C5] px-6 text-sm font-semibold text-white transition hover:bg-[#006BA3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5] disabled:cursor-not-allowed disabled:opacity-60"
				>
					{submitting ? 'Signing in...' : 'Sign In'}
				</button>
			</div>
		</form>

		<p class="mt-6 text-center text-[13px] text-[#64748B]">
			Need an account?
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={registerHref}
				class="ml-1 font-semibold text-[#0082C5] hover:text-[#006BA3] hover:underline"
			>
				Register
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</p>
	</div>
</section>
