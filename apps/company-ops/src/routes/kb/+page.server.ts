import { loadArticles } from '#lib/server/desk.ts';
import { CATEGORIES } from '#lib/desk.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const articles = await loadArticles();
	return {
		groups: CATEGORIES.map((category) => ({
			category,
			articles: articles.filter((a) => a.category === category)
		}))
	};
};
