import { redirect } from '@sveltejs/kit';

/** @type {import('./$types').RequestHandler} */
export const POST = async ({ locals: { supabase } }) => {
	if (supabase) {
		await supabase.auth.signOut();
	}

	redirect(303, '/');
};
