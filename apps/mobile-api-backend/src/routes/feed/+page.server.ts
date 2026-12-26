import { listContent, related } from '#lib/lyeve/index.ts';
import { lyeve, NOTICES } from '#lib/server/lyeve.ts';
import { listByCursor } from '#lib/server/feed.ts';
import type { PageServerLoad } from './$types';

interface Notice {
	title: string;
	slug: string;
	severity?: string;
	body?: string;
	effective_from?: string;
}

const PAGE_SIZE = 4;

export const load: PageServerLoad = async ({ url }) => {
	const cursor = url.searchParams.get('cursor') ?? '';

	// The two reads the same collection offers, side by side. The cursor route
	// honors a limit from 1 to 1000, the offset route from 1 to 200.
	const [page, offsetRows] = await Promise.all([
		listByCursor<Notice>(lyeve, NOTICES, { limit: PAGE_SIZE, cursor, populate: ['line'] }),
		listContent<Notice>(lyeve, NOTICES, { limit: PAGE_SIZE })
	]);

	return {
		pageSize: PAGE_SIZE,
		cursor,
		nextCursor: page.next_cursor,
		requestPath: `/api/v1/content/${NOTICES}/cursor?limit=${PAGE_SIZE}${
			cursor ? `&cursor=${cursor}` : ''
		}&populate=line`,
		notices: page.data.map((row) => ({
			id: row.id,
			title: row.data.title,
			slug: row.data.slug,
			severity: row.data.severity ?? 'info',
			body: row.data.body ?? '',
			effectiveFrom: row.data.effective_from ?? null,
			createdAt: row.created_at,
			line: related<{ title: string; mode?: string }>(row.data, 'line')?.title ?? 'Network wide'
		})),
		// What the offset route did with the same limit, shown rather than
		// described.
		offset: { asked: PAGE_SIZE, got: offsetRows.length }
	};
};
