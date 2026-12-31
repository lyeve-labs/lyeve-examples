import { countByTopic, readForumComments } from '#lib/server/comments.ts';
import { loadTopics, sortForBoard } from '#lib/server/topics.ts';
import { CATEGORIES } from '#lib/forum.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	// Two reads, not one per topic. The aggregate route does not group by the
	// plain text column that names a reply's topic, so every reply count on this
	// page comes out of one pass over the forum's replies grouped in memory. A
	// forum with real volume would keep the counters somewhere that can answer
	// without it.
	const [topics, comments] = await Promise.all([loadTopics(), readForumComments()]);
	const counts = countByTopic(comments);

	const rows = sortForBoard(topics).map((topic) => ({
		slug: topic.slug,
		title: topic.title,
		category: topic.category,
		authorName: topic.authorName,
		pinned: topic.pinned,
		locked: topic.locked,
		startedAt: topic.startedAt,
		excerpt: topic.body.split('\n\n')[0]?.slice(0, 180) ?? '',
		replies: counts[topic.id]?.approved ?? 0,
		pending: counts[topic.id]?.pending ?? 0,
		lastPostedAt: counts[topic.id]?.lastPostedAt ?? null
	}));

	// Grouping is the app's job: a list comes back flat, and the engine does not
	// sort by a text column such as category.
	return {
		groups: CATEGORIES.map((category) => ({
			...category,
			topics: rows.filter((row) => row.category === category.slug)
		})).filter((group) => group.topics.length > 0),
		total: rows.length
	};
};
