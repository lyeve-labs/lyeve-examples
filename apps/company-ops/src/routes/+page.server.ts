import { loadInbox, loadReplyCounts } from '#lib/server/desk.ts';
import { TICKET_STATUSES, isTicketStatus } from '#lib/desk.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const requested = url.searchParams.get('view');
	const view = isTicketStatus(requested) ? requested : 'open';

	const [inbox, counts] = await Promise.all([loadInbox(), loadReplyCounts()]);

	return {
		view,
		tickets: inbox[view].map((ticket) => ({
			...ticket,
			replies: counts[ticket.id]?.sent ?? 0,
			drafts: counts[ticket.id]?.drafts ?? 0
		})),
		counts: Object.fromEntries(TICKET_STATUSES.map((s) => [s, inbox[s].length])) as Record<
			(typeof TICKET_STATUSES)[number],
			number
		>
	};
};
