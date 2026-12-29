import { createBrowserClient, createServerClient, isBrowser } from '@supabase/ssr';
import {
	PUBLIC_SUPABASE_ANON_KEY,
	PUBLIC_SUPABASE_PUBLISHABLE_KEY,
	PUBLIC_SUPABASE_URL
} from '$app/env/public';

/** @type {import('./$types').LayoutLoad} */
export const load = async ({ data, depends, fetch }) => {
	depends('supabase:auth');

	const supabaseUrl = PUBLIC_SUPABASE_URL;
	const supabaseKey = PUBLIC_SUPABASE_ANON_KEY ?? PUBLIC_SUPABASE_PUBLISHABLE_KEY;

	const supabase =
		supabaseUrl && supabaseKey
			? isBrowser()
				? createBrowserClient(supabaseUrl, supabaseKey, {
						global: {
							fetch
						}
					})
				: createServerClient(supabaseUrl, supabaseKey, {
						global: {
							fetch
						},
						cookies: {
							getAll() {
								return data.cookies;
							}
						}
					})
			: null;

	return {
		supabase,
		session: data.session,
		user: data.user,
		role: data.role
	};
};
