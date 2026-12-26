import { loadRequests } from '#lib/server/requests.ts';
import { REQUEST_STATES, daysBetween } from '#lib/desk.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const requests = await loadRequests();
	const now = new Date().toISOString();

	// Grouping by state happens here, so ordering by deadline does too. The
	// engine could sort by due_at, but one read already covers every column.
	// Asking per state would be one request per column and the same rows.
	return {
		columns: REQUEST_STATES.map((state) => ({
			state,
			requests: requests
				.filter((r) => r.state === state)
				.map((r) => ({
					slug: r.slug,
					title: r.title,
					type: r.type,
					subjectName: r.subjectName,
					handlerName: r.handlerName,
					daysLeft: daysBetween(now, r.dueAt),
					receivedAt: r.receivedAt
				}))
		}))
	};
};
