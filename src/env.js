import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		schema: (value) => (value && value.trim().length > 0 ? value.trim() : undefined),
		description: 'Public Supabase project URL.'
	},
	PUBLIC_SUPABASE_ANON_KEY: {
		public: true,
		schema: (value) => (value && value.trim().length > 0 ? value.trim() : undefined),
		description: 'Public Supabase anonymous API key.'
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		schema: (value) => (value && value.trim().length > 0 ? value.trim() : undefined),
		description: 'Public Supabase publishable API key.'
	}
});
