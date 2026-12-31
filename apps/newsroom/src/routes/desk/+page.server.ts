import { listDeskStories, bodyField, type DeskEntry } from '#lib/server/stories.ts';
import { listAssignments, type Assignment } from '#lib/server/review.ts';
import type { PageServerLoad } from './$types';

const DESK_STATUSES = ['draft', 'published', 'archived'] as const;

export const load: PageServerLoad = async ({ url }) => {
	const wanted = url.searchParams.get('status');
	const status = DESK_STATUSES.includes(wanted as (typeof DESK_STATUSES)[number]) ? wanted : null;

	// The unfiltered page carries every story, which is what the status counts
	// are built from. The filtered request is made only when a status is chosen,
	// so the `?status=` the admin route offers is exercised rather than
	// reimplemented here.
	const [everything, assignments] = await Promise.all([
		listDeskStories(null, 500),
		listAssignments()
	]);
	const shown = status ? await listDeskStories(status, 500) : everything;

	const byEntry = new Map<string, Assignment>();
	for (const a of assignments) byEntry.set(a.entry_id, a);

	return {
		status,
		total: everything.total_count,
		counts: DESK_STATUSES.map((s) => ({
			status: s,
			count: everything.data.filter((e) => e.status === s).length
		})),
		rows: shown.data.map((entry) => row(entry, byEntry.get(entry.id)))
	};
};

function row(entry: DeskEntry, assignment: Assignment | undefined) {
	return {
		id: entry.id,
		title: entry.title,
		slug: entry.slug,
		standfirst: bodyField(entry.body, 'standfirst'),
		status: entry.status,
		revision: entry.current_rev,
		embargo: entry.scheduled_publish_at ?? null,
		updatedAt: entry.updated_at,
		review: assignment ? { id: assignment.id, status: assignment.status } : null
	};
}
