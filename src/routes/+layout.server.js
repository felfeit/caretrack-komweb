/** @type {import('./$types').LayoutServerLoad} */
export const load = async ({ locals: { supabase, safeGetSession }, cookies }) => {
	const { session, user } = await safeGetSession();

	/** @type {'reporter' | 'operator' | null} */
	let role = null;

	if (user && supabase) {
		role = 'reporter';

		const { data: profile, error } = await supabase
			.from('profiles')
			.select('role')
			.eq('id', user.id)
			.maybeSingle();

		if (!error && (profile?.role === 'operator' || profile?.role === 'reporter')) {
			role = profile.role;
		}
	}

	return {
		session,
		user,
		role,
		cookies: cookies.getAll()
	};
};
