<script>
	/**
	 * @typedef {import('#lib/realtime/reports.js').StatusFilterValue} StatusFilterValue
	 */

	/**
	 * @type {{
	 *   activeFilter: StatusFilterValue;
	 *   loading?: boolean;
	 *   onSelect: (filter: StatusFilterValue) => void;
	 * }}
	 */
	let { activeFilter, loading = false, onSelect } = $props();

	/** @type {ReadonlyArray<{ value: StatusFilterValue; label: string }>} */
	const OPTIONS = [
		{ value: 'all', label: 'All' },
		{ value: 'open', label: 'Open' },
		{ value: 'in_progress', label: 'In Progress' },
		{ value: 'resolved', label: 'Resolved' }
	];
</script>

<div
	role="group"
	aria-label="Filter reports by status"
	class="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#E6EAF2] bg-white p-1"
>
	{#each OPTIONS as option (option.value)}
		<button
			type="button"
			aria-pressed={activeFilter === option.value}
			disabled={loading && activeFilter === option.value}
			onclick={() => onSelect(option.value)}
			class={activeFilter === option.value
				? 'rounded-full bg-[#0B1221] px-4 py-1.5 text-[13px] font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]'
				: 'rounded-full px-4 py-1.5 text-[13px] font-medium text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0082C5]'}
		>
			{option.label}
		</button>
	{/each}
</div>
