import { page, openings } from '#lib/server/site.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	// Two independent reads, so they go out together rather than in series.
	const [home, roles] = await Promise.all([page('home'), openings()]);

	return {
		home,
		// The teaser shows the first three in the site's own running order. The
		// list helper sends no sort, and the engine serves at least 25 rows a
		// page, so both happen here.
		featuredRoles: roles.slice(0, 3),
		openRoleCount: roles.length
	};
};
