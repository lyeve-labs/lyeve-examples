import { lyeve, STORIES } from './lyeve';
import { getDeskStory, type DeskEntry } from './stories';
import { getRevision } from './revisions';

/**
 * A story has one status, and `PUT /api/admin/content/{id}` is the write that
 * moves it here.
 *
 * The engine keeps the entry and a row in the table the public read routes
 * serve, and the admin write puts the status into both. `draft` and `archived`
 * keep a story off the public list.
 *
 * `PUT /api/v1/content/{schema}/{id}/publish` and `/unpublish` move the same
 * status and file no revision, so a story published that way still reads as a
 * draft in its version history. The admin write files one, with its note.
 */

export interface StoryDraft {
	title: string;
	slug: string;
	standfirst: string;
	body: string;
	dateline: string;
	desk?: string;
	reporter?: string;
	cover_media_id?: string;
}

/**
 * Rewrites a story, which files a revision when something changed.
 *
 * The update replaces `body` wholesale rather than merging it, so a partial
 * body silently drops the fields it omits and the whole field set goes on every
 * save. An unset relation is sent as null rather than left out, because
 * JSON.stringify drops an undefined value and a key the engine never sees
 * leaves its column exactly as it was: dropping `desk` does not clear the desk,
 * it keeps it.
 */
export async function saveStory(
	id: string,
	fields: StoryDraft,
	changeNote: string
): Promise<DeskEntry> {
	return lyeve.request<DeskEntry>('admin', `/api/admin/content/${id}`, {
		method: 'PUT',
		body: JSON.stringify({
			schema: STORIES,
			slug: fields.slug,
			title: fields.title,
			body: {
				title: fields.title,
				slug: fields.slug,
				standfirst: fields.standfirst,
				body: fields.body,
				dateline: fields.dateline,
				desk: fields.desk ?? null,
				reporter: fields.reporter ?? null,
				cover_media_id: fields.cover_media_id ?? null
			},
			change_note: changeNote
		})
	});
}

export async function publishStory(id: string, changeNote = 'published'): Promise<void> {
	await setStatus(id, 'published', changeNote);
}

export async function unpublishStory(
	id: string,
	changeNote = 'pulled back to draft'
): Promise<void> {
	await setStatus(id, 'draft', changeNote);
}

export async function archiveStory(id: string, changeNote = 'archived'): Promise<void> {
	await setStatus(id, 'archived', changeNote);
}

/**
 * Only admin and super_admin may send `published` or `archived`. An editor gets
 * a 403 and is expected to go through review instead. This app authenticates as
 * a super_admin, so the restriction is invisible here and worth stating rather
 * than discovering.
 */
async function setStatus(
	id: string,
	status: DeskEntry['status'],
	changeNote: string
): Promise<void> {
	await lyeve.request('admin', `/api/admin/content/${id}`, {
		method: 'PUT',
		body: JSON.stringify({ status, change_note: changeNote })
	});
}

/**
 * Restores a story to an earlier revision.
 *
 * The content plugin has a route for this, `POST /api/admin/content/{id}/rollback`,
 * and it does the right thing to the entry and to the revision history: it
 * writes the old content back and files it as a new revision rather than
 * deleting anything. It also puts back the revision's status, so a published
 * story rolled back to a draft revision leaves the site. Engine 0.70.0 and
 * earlier also write the old slug to the body and the public read table while
 * the entry's own slug stays. A later release keeps the current one.
 *
 * Sending the old title and body through the ordinary update route leaves the
 * status and the slug where they are, so that is what this does. It files a new
 * revision when the copy differs from the current one, and the change note
 * names the revision it came from.
 */
export async function restoreRevision(id: string, revisionNum: number): Promise<DeskEntry> {
	const [rev, current] = await Promise.all([getRevision(id, revisionNum), getDeskStory(id)]);
	if (!current) throw new Error(`story ${id} is gone`);

	// A restore brings back the copy, not the address. The slug is left at its
	// current value in the body as well as at the top level, because the body's
	// slug is what the mirror writes into the public table and a stale one there
	// would move the story's public URL back without moving the desk's.
	return lyeve.request<DeskEntry>('admin', `/api/admin/content/${id}`, {
		method: 'PUT',
		body: JSON.stringify({
			schema: STORIES,
			slug: current.slug,
			title: rev.title,
			body: { ...rev.body, slug: current.slug },
			change_note: `restored revision ${revisionNum}`
		})
	});
}

/**
 * Sets an embargo.
 *
 * `scheduled_publish_at` must be in the future or the route answers 400. A
 * background worker in the content plugin polls every thirty seconds and
 * publishes the story once the time has passed, if it is a draft then. It
 * writes the way the desk does, so the story reaches the front page and a
 * revision is filed.
 *
 * Publishing or archiving the story first leaves the embargo set. A story moved
 * back to draft after its time then goes out on the next pass, so clear the
 * embargo to keep it back.
 */
export async function setEmbargo(id: string, publishAt: string): Promise<void> {
	await lyeve.request('admin', `/api/admin/content/${id}/entry-schedule`, {
		method: 'PUT',
		body: JSON.stringify({ scheduled_publish_at: publishAt, timezone: 'UTC' })
	});
}

export async function clearEmbargo(id: string): Promise<void> {
	await lyeve.request('admin', `/api/admin/content/${id}/entry-schedule`, { method: 'DELETE' });
}
