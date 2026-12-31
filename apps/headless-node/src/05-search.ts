/**
 * Step 5. Search, and how content reaches it.
 *
 *   pnpm run search
 *
 * This script searches on the admin router, behind a token. The public route,
 * /api/v1/search/{schema}, answers anyone, but only for the types a tenant
 * lists as public. Both need a license with the search capability, because at
 * the free tier the search plugin does not start.
 *
 * It reads the catalog table. POST /api/admin/content writes there itself. An
 * entry written through the v1 route, which the SDK exports as
 * createContent(), is copied there by the engine a moment after the write
 * answers. This script writes one entry that way and searches until the copy
 * is there.
 *
 * Safe to run repeatedly. The demonstration entry is written once.
 */
import { setTimeout as delay } from 'node:timers/promises';
import type { Content, HttpClient } from '@lyeve-labs/client';
import { createContent, search, type SearchResponse } from '@lyeve-labs/client-rest';
import { ARTICLES, SLUG_PREFIX, heading, note, row, run, section, signIn, signedInClient } from './lyeve.ts';

const PUBLIC_SLUG = `${SLUG_PREFIX}isotope-2-4-release-notes`;
const PUBLIC_TERM = 'Isotope';
const INDEXED_TERM = 'backpressure';

async function bySlug(client: HttpClient, slug: string): Promise<Content[]> {
	const query = new URLSearchParams({ limit: '25', 'filters[slug]': slug });
	return client.get<Content[]>(`/api/v1/content/${ARTICLES}?${query.toString()}`);
}

function report(label: string, found: SearchResponse): void {
	row(label, `total ${found.total}`);
	for (const hit of found.results) {
		row('  hit', `${hit.title}  (${hit.schema}, ${hit.status})`);
	}
}

/** Searches until the engine has copied the entry, for five seconds at most. */
async function searchForCopy(term: string, client: HttpClient): Promise<SearchResponse> {
	let found = await search(term, client);
	for (let i = 0; i < 20 && found.total === 0; i++) {
		await delay(250);
		found = await search(term, client);
	}
	return found;
}

await run(async () => {
	heading('05  Search');

	const client = signedInClient(await signIn());

	section('Content written through the admin route');
	report(`search "${INDEXED_TERM}"`, await search(INDEXED_TERM, client));

	section('Now write one entry through the public route');
	const existing = await bySlug(client, PUBLIC_SLUG);
	if (existing.length > 0) {
		row(PUBLIC_SLUG, 'already written on an earlier run');
	} else {
		// This is the SDK's own createContent, and it posts to
		// /api/v1/content/{type}. The write succeeds. The row is real.
		await createContent(
			ARTICLES,
			{
				title: `${PUBLIC_TERM} 2.4 release notes`,
				slug: PUBLIC_SLUG,
				summary: 'Ingest workers now shed load instead of queueing it. Two config keys were renamed.',
				body: 'The scheduler no longer buffers work it cannot start within the window. A rejected batch is reported to the caller with the window it missed, so a retry can be scheduled rather than guessed.',
				read_minutes: 2
			},
			client
		);
		row(PUBLIC_SLUG, 'written through POST /api/v1/content');
	}

	section('The public route reads it back');
	const written = await bySlug(client, PUBLIC_SLUG);
	row('rows on the v1 router', written.length);
	row('title', written.length > 0 ? String(written[0].data.title) : '(missing)');

	section('What search answers');
	const copied = await searchForCopy(PUBLIC_TERM, client);
	report(`search "${PUBLIC_TERM}"`, copied);
	if (copied.total > 0) {
		note('The engine copied the entry into the catalog table, so the admin UI lists it too, under the same id.');
	} else {
		note('No hit after five seconds. An engine older than 0.54.0 does not copy an entry written this way.');
	}

	section('Searching a subset');
	// The SDK's search() sends q and nothing else. The route also takes schema,
	// status, tags, limit, offset and highlight, so a real search page builds
	// its own query on the same client.
	const scoped = new URLSearchParams({ q: INDEXED_TERM, schema: ARTICLES, limit: '5', highlight: 'true' });
	const page = await client.get<SearchResponse>(`/api/admin/search?${scoped.toString()}`);
	row('scoped to one type', `total ${page.total}, limit ${page.limit}, offset ${page.offset}`);

	section('The rule that follows from this');
	note('Write with POST /api/admin/content. It records who wrote the entry, and it refuses a slug that is taken with a 409.');
	note('The v1 write route does not record who wrote it, and it answers 201 for a taken slug. Its entry reaches search a moment later.');
});
