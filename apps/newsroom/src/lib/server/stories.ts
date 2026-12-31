import { listContent, getContent, getContentBySlug, related } from '#lib/lyeve/index.ts';
import { lyeve, STORIES } from './lyeve';

/**
 * A story as the public read routes return it.
 *
 * `_status` is a system column, not a field this app declared. It exists
 * because `news_stories` was applied with `with_draft_publish: true`, and on
 * every dialect the read projection includes it.
 */
export interface StoryFields {
	title: string;
	slug: string;
	standfirst?: string;
	body?: string;
	dateline?: string;
	cover_media_id?: string;
	_status?: string;
}

/** A story as the admin content route returns it, which is a different record. */
export interface DeskEntry {
	id: string;
	schema: string;
	slug: string;
	title: string;
	body: Record<string, unknown>;
	status: 'draft' | 'published' | 'archived';
	published_at?: string;
	scheduled_publish_at?: string;
	scheduled_unpublish_at?: string;
	current_rev: number;
	created_at: string;
	updated_at: string;
}

interface Paginated<T> {
	data: T[];
	total_count: number;
	limit: number;
	offset: number;
}

export interface FrontPageStory {
	id: string;
	title: string;
	slug: string;
	standfirst: string;
	dateline: string;
	coverId: string | null;
	filedAt: string;
	desk: string | null;
	reporter: string;
}

/**
 * The public front page.
 *
 * This is a plain `GET /api/v1/content/news_stories`, with no status parameter
 * of any kind. The schema carries `with_draft_publish`, so the engine appends
 * `(_status = 'published' OR _status IS NULL)` to the query itself. Anything
 * this returns is a story the engine considers published.
 */
export async function listPublishedStories(limit = 25): Promise<FrontPageStory[]> {
	const rows = await listContent<StoryFields>(lyeve, STORIES, {
		limit,
		populate: ['desk', 'reporter']
	});
	return rows.map(toFrontPageStory);
}

/**
 * One story for the public site.
 *
 * A slug lookup is a filtered list, and the draft filter above applies to it
 * too, so an unpublished story is a 404 here. That is the difference between
 * this and the desk preview: see `getStoryForPreview`.
 */
export async function getPublishedStory(slug: string) {
	const row = await getContentBySlug<StoryFields>(lyeve, STORIES, slug, {
		populate: ['desk', 'reporter']
	});
	if (!row) return null;
	return {
		...toFrontPageStory(row),
		body: row.data.body ?? '',
		reporterBio: related<{ bio?: string }>(row.data, 'reporter')?.bio ?? null
	};
}

/**
 * One story for the desk, read through the public route by id.
 *
 * The get-by-id route serves an unpublished story to a caller who may read
 * drafts, and this app's credential may. The story is absent from the list at
 * the same time, which is what makes an editor preview possible without a
 * second copy of the content. A caller who may read only published stories
 * gets a 404 for the same id.
 */
export async function getStoryForPreview(id: string) {
	const row = await getContent<StoryFields>(lyeve, STORIES, id, {
		populate: ['desk', 'reporter']
	});
	if (!row) return null;
	return {
		...toFrontPageStory(row),
		body: row.data.body ?? '',
		status: row.data._status ?? null
	};
}

/**
 * The desk list, over every status.
 *
 * This is the admin content route, not the public one. It pages properly: a
 * caller-chosen limit up to 500 and a real `total_count`, neither of which the
 * public read route offers. The `status` here is the value the public routes
 * return as `_status`.
 */
export async function listDeskStories(
	status: string | null,
	limit = 50,
	offset = 0
): Promise<Paginated<DeskEntry>> {
	const q = new URLSearchParams({ schema: STORIES, limit: String(limit), offset: String(offset) });
	if (status) q.set('status', status);
	const res = await lyeve.request<Paginated<DeskEntry>>('admin', `/api/admin/content?${q}`);
	return { ...res, data: Array.isArray(res.data) ? res.data : [] };
}

export async function getDeskStory(id: string): Promise<DeskEntry | null> {
	try {
		return await lyeve.request<DeskEntry>('admin', `/api/admin/content/${id}`);
	} catch (err) {
		if (isNotFound(err)) return null;
		throw err;
	}
}

function toFrontPageStory(row: {
	id: string;
	data: StoryFields;
	created_at: string;
}): FrontPageStory {
	return {
		id: row.id,
		title: row.data.title,
		slug: row.data.slug,
		standfirst: row.data.standfirst ?? '',
		dateline: row.data.dateline ?? '',
		coverId: row.data.cover_media_id ?? null,
		filedAt: row.created_at,
		desk: related<{ title: string }>(row.data, 'desk')?.title ?? null,
		reporter: related<{ title: string }>(row.data, 'reporter')?.title ?? 'Staff reporter'
	};
}

export function isNotFound(err: unknown): boolean {
	return !!err && typeof err === 'object' && (err as { status?: number }).status === 404;
}

/** Reads a field the desk stores inside the entry body. */
export function bodyField(body: Record<string, unknown>, key: string): string {
	const v = body[key];
	return typeof v === 'string' ? v : '';
}
