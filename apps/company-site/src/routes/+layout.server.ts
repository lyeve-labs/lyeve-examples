import { pagesInSection } from '#lib/server/site.ts';
import type { LayoutServerLoad } from './$types';

/**
 * The footer column is content, not markup, so it is loaded once for every page
 * rather than restated in each route. filters[section] narrows the list on the
 * server, with an equality match on one column.
 */
export const load: LayoutServerLoad = async () => {
	const resources = await pagesInSection('resources');

	return {
		footerLinks: resources.map((p) => ({ slug: p.slug, title: p.title }))
	};
};
