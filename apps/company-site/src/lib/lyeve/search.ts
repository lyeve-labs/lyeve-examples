import type { LyeveClient } from './client.ts';

export interface SearchHit {
	entry_id: string;
	schema: string;
	slug: string;
	title: string;
	body: Record<string, unknown>;
	status: string;
}

export interface SearchResponse {
	results: SearchHit[];
	total: number;
	limit: number;
	offset: number;
	query: string;
}

/**
 * Full-text search.
 *
 * This calls the admin route, which needs a credential, so a search box is
 * proxied by the app. The engine also serves `/api/v1/search/{schema}` to
 * anyone, for the schemas a tenant lists as public. Both need a license with
 * the search capability.
 *
 * It reads `sys_content_entries`. An entry written through `createContent` is
 * there when the write answers. The engine copies one written to the public v1
 * endpoint a moment later, so a search in the same instant can miss it.
 */
export async function search(
	client: LyeveClient,
	query: string,
	opts: { schema?: string; limit?: number; offset?: number } = {}
): Promise<SearchResponse> {
	const q = new URLSearchParams({ q: query });
	if (opts.schema) q.set('schema', opts.schema);
	if (opts.limit) q.set('limit', String(opts.limit));
	if (opts.offset) q.set('offset', String(opts.offset));

	const empty: SearchResponse = { results: [], total: 0, limit: 20, offset: 0, query };
	if (!query.trim()) return empty;

	const res = await client.request<SearchResponse>('admin', `/api/admin/search?${q.toString()}`);
	return res ?? empty;
}
