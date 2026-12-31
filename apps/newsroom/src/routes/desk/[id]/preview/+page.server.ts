import { error } from '@sveltejs/kit';
import { getStoryForPreview } from '#lib/server/stories.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	// This is the same public read route the site uses, addressed by id instead
	// of by slug. The list route narrows to published rows. The get-by-id route
	// serves an unpublished story to a caller who may read drafts, and this
	// server's credential may. That is what makes an editor preview possible
	// without a second store. A caller who may not gets a 404 for the same id.
	const story = await getStoryForPreview(params.id);
	if (!story) error(404, 'No such story');

	return { story };
};
