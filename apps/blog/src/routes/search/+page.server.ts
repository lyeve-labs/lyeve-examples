import { search } from '#lib/lyeve/index.ts';
import { lyeve, POSTS } from '#lib/server/lyeve.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const query = url.searchParams.get('q') ?? '';

	// This page searches through the admin route, which needs the credential.
	// The public search route answers only for the types a tenant lists as
	// public, and this app lists none, so the app proxies rather than letting
	// the browser call the engine directly.
	const results = await search(lyeve, query, { schema: POSTS, limit: 20 });

	return {
		query,
		total: results.total,
		hits: results.results.map((hit) => ({
			id: hit.entry_id,
			title: hit.title,
			slug: hit.slug,
			excerpt: typeof hit.body?.excerpt === 'string' ? hit.body.excerpt : ''
		}))
	};
};
