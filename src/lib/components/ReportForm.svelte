<script>
	import { enhance } from '$app/forms';
	import HeroIcon from '#lib/components/HeroIcon.svelte';
	import {
		MAX_LOCATION_LENGTH,
		MAX_TITLE_LENGTH,
		validatePhotoFile
	} from '#lib/validation/reports.js';

	/**
	 * @type {{
	 *   open: boolean;
	 *   form: import('../../routes/reports/$types').ActionData;
	 *   onClose: () => void;
	 *   onCreated?: (report: import('#lib/realtime/reports.js').ReportRow) => void;
	 * }}
	 */
	let { open, form, onClose, onCreated } = $props();

	let title = $state('');
	let location = $state('');
	let submitting = $state(false);
	/** @type {string | null} */
	let previewUrl = $state(null);
	let selectedFileName = $state('');
	let selectedFileSize = $state(0);
	let clientPhotoError = $state('');
	/** @type {HTMLInputElement | null} */
	let fileInputEl = $state(null);
	/** @type {HTMLInputElement | null} */
	let titleInputEl = $state(null);

	let createForm = $derived(form?.action === 'create' ? form : null);

	let fieldErrors = $derived.by(() => {
		/** @type {Record<string, string>} */
		const map = {};
		const fields = createForm && 'error' in createForm ? (createForm.error?.fields ?? []) : [];
		for (const item of fields) {
			if (!map[item.field]) {
				map[item.field] = item.message;
			}
		}
		return map;
	});

	let photoError = $derived(clientPhotoError || fieldErrors.photo || '');
	let titleLength = $derived(title.trim().length);
	let locationLength = $derived(location.trim().length);

	$effect(() => {
		if (open) {
			titleInputEl?.focus();
		} else {
			clearPhotoSelection();
		}
	});

	$effect(() => {
		if (
			createForm &&
			'error' in createForm &&
			createForm.error &&
			'values' in createForm &&
			createForm.values
		) {
			title = createForm.values.title ?? '';
			location = createForm.values.location ?? '';
		}
	});

	$effect(() => {
		const currentUrl = previewUrl;
		return () => {
			if (currentUrl) {
				URL.revokeObjectURL(currentUrl);
			}
		};
	});

	function clearPhotoSelection() {
		previewUrl = null;
		selectedFileName = '';
		selectedFileSize = 0;
		clientPhotoError = '';
		if (fileInputEl) {
			fileInputEl.value = '';
		}
	}

	/**
	 * @param {number} bytes
	 * @returns {string}
	 */
	function formatBytes(bytes) {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	/**
	 * @param {Event} event
	 */
	function handlePhotoChange(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0] ?? null;

		if (!file) {
			clearPhotoSelection();
			return;
		}

		const validation = validatePhotoFile(file);
		if (!validation.valid) {
			previewUrl = null;
			selectedFileName = file.name;
			selectedFileSize = file.size;
			clientPhotoError = validation.message;
			return;
		}

		clientPhotoError = '';
		selectedFileName = file.name;
		selectedFileSize = file.size;
		previewUrl = URL.createObjectURL(file);
	}

	/**
	 * @param {KeyboardEvent} event
	 */
	function handleKeydown(event) {
		if (open && event.key === 'Escape' && !submitting) {
			event.preventDefault();
			onClose();
		}
	}

	/**
	 * @param {MouseEvent} event
	 */
	function handleBackdropClick(event) {
		if (event.target === event.currentTarget && !submitting) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="report-form-heading"
		tabindex="-1"
		onclick={handleBackdropClick}
		onkeydown={handleKeydown}
		class="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/60 p-4 backdrop-blur-xs sm:p-6"
	>
		<div
			class="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[24px] border border-[#E6EAF2] bg-white p-6 shadow-2xl sm:p-7"
		>
			<div class="flex items-start justify-between gap-4">
				<div>
					<h2
						id="report-form-heading"
						class="font-display text-[20px] leading-snug font-bold tracking-[-0.02em] text-[#0F172A]"
					>
						Submit a Facility Damage Report
					</h2>
					<p class="mt-1 text-[13.5px] leading-relaxed text-[#64748B]">
						Describe the damaged campus facility and optionally attach a photo as evidence.
					</p>
				</div>

				<button
					type="button"
					disabled={submitting}
					onclick={onClose}
					aria-label="Close report dialog"
					class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5] disabled:opacity-50"
				>
					<HeroIcon name="x-mark" class="h-5 w-5" />
				</button>
			</div>

			{#if createForm && 'error' in createForm && createForm.error && (!createForm.error.fields || createForm.error.fields.length === 0)}
				<div
					role="alert"
					class="mt-5 flex items-start gap-2.5 rounded-xl bg-[#FEF0F1] px-4 py-3 text-[13px] font-medium text-[#C81E25]"
				>
					<HeroIcon name="exclamation-circle" class="mt-0.5 h-4 w-4 shrink-0 text-[#EE3239]" />
					<span>{createForm.error.message}</span>
				</div>
			{/if}

			<form
				method="POST"
				action="?/create"
				enctype="multipart/form-data"
				{@attach enhance(() => {
					submitting = true;
					return async ({ result, update }) => {
						submitting = false;
						await update({ reset: false });
						if (result.type === 'success') {
							title = '';
							location = '';
							clearPhotoSelection();
							const created =
								result.data && typeof result.data === 'object' && 'data' in result.data
									? /** @type {import('#lib/realtime/reports.js').ReportRow} */ (result.data.data)
									: null;
							if (created) {
								onCreated?.(created);
							}
							onClose();
						}
					};
				})}
				class="mt-5 space-y-4"
				novalidate
			>
				<div>
					<div class="flex items-center justify-between gap-2">
						<label for="report-title" class="block text-[13px] font-semibold text-[#0F172A]">
							Title
						</label>
						<span class="text-[12px] font-medium text-[#64748B] tabular-nums">
							{titleLength}/{MAX_TITLE_LENGTH}
						</span>
					</div>
					<input
						bind:this={titleInputEl}
						id="report-title"
						name="title"
						type="text"
						maxlength={MAX_TITLE_LENGTH}
						required
						bind:value={title}
						aria-invalid={fieldErrors.title ? 'true' : undefined}
						aria-describedby={fieldErrors.title ? 'report-title-error' : undefined}
						class="mt-1.5 block h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0082C5] focus:ring-2 focus:ring-[#0082C5]/20 focus:outline-none"
						placeholder="Broken projector in Room 201"
					/>
					{#if fieldErrors.title}
						<p id="report-title-error" class="mt-1.5 text-[12px] font-medium text-[#C81E25]">
							{fieldErrors.title}
						</p>
					{/if}
				</div>

				<div>
					<div class="flex items-center justify-between gap-2">
						<label for="report-location" class="block text-[13px] font-semibold text-[#0F172A]">
							Location
						</label>
						<span class="text-[12px] font-medium text-[#64748B] tabular-nums">
							{locationLength}/{MAX_LOCATION_LENGTH}
						</span>
					</div>
					<input
						id="report-location"
						name="location"
						type="text"
						maxlength={MAX_LOCATION_LENGTH}
						required
						bind:value={location}
						aria-invalid={fieldErrors.location ? 'true' : undefined}
						aria-describedby={fieldErrors.location ? 'report-location-error' : undefined}
						class="mt-1.5 block h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0082C5] focus:ring-2 focus:ring-[#0082C5]/20 focus:outline-none"
						placeholder="Engineering Building, 2nd Floor"
					/>
					{#if fieldErrors.location}
						<p id="report-location-error" class="mt-1.5 text-[12px] font-medium text-[#C81E25]">
							{fieldErrors.location}
						</p>
					{/if}
				</div>

				<div>
					<label for="report-photo" class="block text-[13px] font-semibold text-[#0F172A]">
						Photo evidence <span class="font-normal text-[#64748B]">(optional)</span>
					</label>

					<input
						bind:this={fileInputEl}
						id="report-photo"
						name="photo"
						type="file"
						accept="image/jpeg,image/png,image/webp"
						onchange={handlePhotoChange}
						aria-invalid={photoError ? 'true' : undefined}
						aria-describedby={photoError ? 'report-photo-error' : 'report-photo-hint'}
						class="sr-only"
					/>

					{#if previewUrl}
						<div
							class="mt-1.5 flex items-center justify-between gap-3 rounded-2xl border border-[#E6EAF2] bg-[#F8FAFC] p-3"
						>
							<div class="flex min-w-0 items-center gap-3">
								<img
									src={previewUrl}
									alt="Selected facility damage preview"
									class="h-14 w-14 shrink-0 rounded-xl border border-[#E6EAF2] object-cover"
								/>
								<div class="min-w-0">
									<p class="truncate text-[13px] font-semibold text-[#0F172A]">
										{selectedFileName}
									</p>
									<p class="text-[12px] text-[#64748B] tabular-nums">
										{formatBytes(selectedFileSize)}
									</p>
								</div>
							</div>

							<button
								type="button"
								onclick={clearPhotoSelection}
								class="shrink-0 rounded-full bg-[#FEF0F1] px-3 py-1.5 text-[12px] font-semibold text-[#C81E25] transition hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE3239]"
							>
								Remove
							</button>
						</div>
					{:else}
						<label
							for="report-photo"
							class="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center transition hover:border-[#0082C5] hover:bg-[#EBF7FD]/40"
						>
							<div
								class="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0082C5] shadow-xs"
							>
								<HeroIcon name="arrow-up-tray" class="h-5 w-5" />
							</div>
							<p class="mt-2.5 text-[13.5px] font-semibold text-[#0F172A]">
								Click to upload a photo
							</p>
							<p id="report-photo-hint" class="mt-0.5 text-[12px] text-[#64748B]">
								JPEG, PNG, or WebP up to 5 MB
							</p>
						</label>
					{/if}

					{#if photoError}
						<p id="report-photo-error" class="mt-1.5 text-[12px] font-medium text-[#C81E25]">
							{photoError}
						</p>
					{/if}
				</div>

				<div class="flex flex-wrap items-center justify-end gap-2.5 pt-2">
					<button
						type="button"
						disabled={submitting}
						onclick={onClose}
						class="inline-flex h-11 items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-5 text-[13.5px] font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5] disabled:opacity-50"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={submitting}
						class="inline-flex h-11 items-center justify-center rounded-full bg-[#0082C5] px-6 text-[13.5px] font-semibold text-white transition hover:bg-[#006BA3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5] disabled:cursor-not-allowed disabled:opacity-60"
					>
						{submitting ? 'Submitting...' : 'Submit Report'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
