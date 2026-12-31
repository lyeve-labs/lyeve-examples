import { isBookable, listPractitioners, listSlots, upcoming } from '#lib/server/booking.ts';
import { dayLabel, timeLabel } from '#lib/schedule.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	// One list of practitioners and one list of slots, joined here. The engine
	// has no reverse relation lookup, and its aggregate route would give the
	// open hours of each person without the next free one, so both come from the
	// slots this page reads anyway.
	const [practitioners, slots] = await Promise.all([listPractitioners(), listSlots()]);

	const free = upcoming(slots).filter(isBookable);
	const openCount = new Map<string, number>();
	const nextFree = new Map<string, string>();

	for (const slot of free) {
		if (!slot.practitionerId) continue;
		openCount.set(slot.practitionerId, (openCount.get(slot.practitionerId) ?? 0) + 1);
		// `free` is already in schedule order, so the first one wins.
		if (!nextFree.has(slot.practitionerId)) nextFree.set(slot.practitionerId, slot.startsAt);
	}

	return {
		practitioners: practitioners.map((person) => {
			const next = nextFree.get(person.id);
			return {
				id: person.id,
				title: person.title,
				slug: person.slug,
				role: person.role,
				bio: person.bio,
				photoId: person.photoId,
				openCount: openCount.get(person.id) ?? 0,
				nextFree: next ? `${dayLabel(next)} at ${timeLabel(next)}` : null
			};
		})
	};
};
