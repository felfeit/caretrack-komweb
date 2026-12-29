<script>
	/**
	 * @type {{
	 *   theme?: 'light' | 'dark';
	 *   size?: 'sm' | 'md' | 'lg';
	 *   showWordmark?: boolean;
	 *   id?: string;
	 * }}
	 */
	let { theme = 'light', size = 'md', showWordmark = true, id = 'caretrack-mark' } = $props();

	const SIZE_MAP = Object.freeze({
		sm: { icon: 'h-6 w-8', text: 'text-base' },
		md: { icon: 'h-7 w-9', text: 'text-lg' },
		lg: { icon: 'h-9 w-12', text: 'text-2xl' }
	});

	let dims = $derived(SIZE_MAP[size] ?? SIZE_MAP.md);
	let wordmarkClass = $derived(theme === 'dark' ? 'text-white' : 'text-[#0F172A]');
</script>

<span class="inline-flex items-center gap-2.5 select-none">
	<svg
		viewBox="0 0 48 36"
		fill="none"
		xmlns="http://www.w3.org/2000/svg"
		aria-hidden="true"
		class={`${dims.icon} shrink-0`}
	>
		<defs>
			<linearGradient
				id={`${id}-green`}
				x1="16"
				y1="2"
				x2="46"
				y2="11"
				gradientUnits="userSpaceOnUse"
			>
				<stop offset="0%" stop-color="#009245" />
				<stop offset="100%" stop-color="#007E7A" />
			</linearGradient>
			<linearGradient
				id={`${id}-blue`}
				x1="9"
				y1="13"
				x2="39"
				y2="23"
				gradientUnits="userSpaceOnUse"
			>
				<stop offset="0%" stop-color="#008FD5" />
				<stop offset="100%" stop-color="#2E64A8" />
			</linearGradient>
			<linearGradient
				id={`${id}-red`}
				x1="2"
				y1="25"
				x2="32"
				y2="34"
				gradientUnits="userSpaceOnUse"
			>
				<stop offset="0%" stop-color="#7B4B7A" />
				<stop offset="45%" stop-color="#C83E53" />
				<stop offset="100%" stop-color="#EE3239" />
			</linearGradient>
		</defs>
		<!-- Top staggered pill (UPJ Green) -->
		<rect x="16" y="2" width="30" height="9" rx="4.5" fill={`url(#${id}-green)`} />
		<!-- Middle staggered pill (UPJ Blue) -->
		<rect x="9" y="13.5" width="30" height="9" rx="4.5" fill={`url(#${id}-blue)`} />
		<!-- Bottom staggered pill (UPJ Red) -->
		<rect x="2" y="25" width="30" height="9" rx="4.5" fill={`url(#${id}-red)`} />
	</svg>

	{#if showWordmark}
		<span class={`font-display font-bold tracking-tight ${dims.text} ${wordmarkClass}`}>
			CareTrack
		</span>
	{/if}
</span>
