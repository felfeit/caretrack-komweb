<script>
	/**
	 * @type {{
	 *   report: import('#lib/realtime/reports.js').ReportRow | null;
	 *   onClose: () => void;
	 * }}
	 */
	let { report, onClose } = $props();

	let imageFailed = $state(false);
	/** @type {HTMLButtonElement | null} */
	let closeButtonEl = $state(null);

	$effect(() => {
		if (!report) return;
		imageFailed = false;
		closeButtonEl?.focus();
	});

	/**
	 * @param {KeyboardEvent} event
	 */
	function handleKeydown(event) {
		if (report && event.key === 'Escape') {
			event.preventDefault();
			onClose();
		}
	}

	/**
	 * @param {MouseEvent} event
	 */
	function handleBackdropClick(event) {
		if (event.target === event.currentTarget) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if report && report.photo_url}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="photo-modal-title"
		tabindex="-1"
		onclick={handleBackdropClick}
		onkeydown={handleKeydown}
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs sm:p-6"
	>
		<div
			class="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
		>
			<div class="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
				<div class="min-w-0">
					<h2 id="photo-modal-title" class="truncate text-base font-semibold text-slate-900">
						{report.title}
					</h2>
					<p class="mt-0.5 truncate text-xs text-slate-600">{report.location}</p>
				</div>

				<button
					bind:this={closeButtonEl}
					type="button"
					onclick={onClose}
					class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
				>
					<span>Close</span>
					<span
						class="hidden rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-500 sm:inline"
					>
						Esc
					</span>
				</button>
			</div>

			<div class="flex flex-1 items-center justify-center overflow-auto bg-slate-950/5 p-4">
				{#if imageFailed}
					<div
						role="status"
						class="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600"
					>
						<p class="font-semibold text-slate-900">Unable to load photo preview.</p>
						<p class="mt-1 text-xs text-slate-500">
							The image for &ldquo;{report.title}&rdquo; could not be displayed in the modal.
						</p>
					</div>
				{:else}
					<img
						src={report.photo_url}
						alt={`Full photo evidence for ${report.title} at ${report.location}`}
						onerror={() => (imageFailed = true)}
						class="max-h-[68vh] w-auto max-w-full rounded-lg border border-slate-200 bg-white object-contain shadow-xs"
					/>
				{/if}
			</div>

			<div
				class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3"
			>
				<span class="text-xs text-slate-500">Press Escape or click outside to close.</span>
				<!-- External Supabase Storage URL; not an internal SvelteKit route. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={report.photo_url}
					target="_blank"
					rel="noopener noreferrer"
					class="text-xs font-semibold text-slate-800 underline underline-offset-2 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
				>
					Open original in new tab
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		</div>
	</div>
{/if}
