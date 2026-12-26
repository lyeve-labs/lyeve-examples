import { listRegistrations } from '#lib/server/events.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	// Newest first, which is the engine's order when a list sends no sort
	// parameter: rows come back created_at DESC.
	const registrations = await listRegistrations();

	return {
		registrations: registrations.map((row) => ({
			id: row.id,
			name: row.name,
			registeredAt: row.registeredAt,
			registeredLabel: row.registeredLabel,
			eventTitle: row.eventTitle,
			eventSlug: row.eventSlug
		}))
	};
};
