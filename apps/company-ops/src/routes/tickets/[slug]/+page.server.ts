import { error, fail } from '@sveltejs/kit';
import { LyeveError } from '#lib/lyeve/index.ts';
import { STATUS_LABEL, canMove, isTicketStatus } from '#lib/desk.ts';
import { addReply, loadThread, loadTicket, sendDraft, setTicketStatus } from '#lib/server/desk.ts';
import type { Actions, PageServerLoad } from './$types';

/** How long the page keeps looking for triage and a draft after a ticket opens. */
const TRIAGE_WINDOW_MS = 5 * 60 * 1000;

/** One shape for every action, so the page reads each field without narrowing. */
interface DeskForm {
	replyError?: string;
	replied?: boolean;
	sendError?: string;
	sent?: boolean;
	statusError?: string;
	authorName?: string;
	body?: string;
}

export const load: PageServerLoad = async ({ params }) => {
	const ticket = await loadTicket(params.slug);
	if (!ticket) error(404, 'No such ticket');
	const thread = await loadThread(ticket.id);

	// The flows run on the engine after the ticket is written, so a fresh
	// ticket has neither a category nor a draft for its first half minute.
	// A seeded ticket has a category and no triage time, and waits for nothing.
	const drafted = thread.some((r) => r.draft || r.sources !== '');
	const fresh = Date.now() - Date.parse(ticket.openedAt) < TRIAGE_WINDOW_MS;

	return {
		ticket,
		replies: thread.filter((r) => !r.draft),
		drafts: thread.filter((r) => r.draft),
		waiting: fresh && (!ticket.category || (ticket.triagedAt !== null && !drafted))
	};
};

export const actions: Actions = {
	reply: async ({ request, params }) => {
		const form = await request.formData();
		const body = String(form.get('body') ?? '').trim();
		const authorName = String(form.get('author_name') ?? '').trim();
		const role = form.get('role') === 'requester' ? 'requester' : 'agent';

		if (!authorName) return fail(400, { replyError: 'Say who is replying.', body } as DeskForm);
		if (!body) return fail(400, { replyError: 'A reply needs a message.', authorName } as DeskForm);

		const ticket = await loadTicket(params.slug);
		if (!ticket) error(404, 'No such ticket');

		try {
			await addReply(ticket, { body, authorName, role });
		} catch (err) {
			return fail(502, { replyError: describe(err, 'The reply was not saved.'), authorName, body } as DeskForm);
		}
		return { replied: true } as DeskForm;
	},

	send: async ({ request, params }) => {
		const form = await request.formData();
		const draftId = String(form.get('draft_id') ?? '');
		const body = String(form.get('body') ?? '').trim();
		const authorName = String(form.get('author_name') ?? '').trim();

		if (!authorName) return fail(400, { sendError: 'Say who is sending it.', body } as DeskForm);
		if (!body) return fail(400, { sendError: 'The reply is empty.', authorName } as DeskForm);

		const ticket = await loadTicket(params.slug);
		if (!ticket) error(404, 'No such ticket');
		const draft = (await loadThread(ticket.id)).find((r) => r.id === draftId && r.draft);
		if (!draft) return fail(409, { sendError: 'That draft was sent already.' } as DeskForm);

		try {
			await sendDraft(ticket, draft, { body, authorName });
		} catch (err) {
			return fail(502, { sendError: describe(err, 'The reply was not sent.'), authorName, body } as DeskForm);
		}
		return { sent: true } as DeskForm;
	},

	status: async ({ request, params }) => {
		const form = await request.formData();
		const next = form.get('status');
		if (!isTicketStatus(next)) return fail(400, { statusError: 'Unknown status.' } as DeskForm);

		const ticket = await loadTicket(params.slug);
		if (!ticket) error(404, 'No such ticket');
		if (!canMove(ticket.status, next)) {
			return fail(409, {
				statusError: `A ticket that is ${STATUS_LABEL[ticket.status].toLowerCase()} cannot move to ${STATUS_LABEL[next].toLowerCase()}.`
			} as DeskForm);
		}

		try {
			await setTicketStatus(ticket, next);
		} catch (err) {
			return fail(502, { statusError: describe(err, 'The status was not changed.') } as DeskForm);
		}
		return {} as DeskForm;
	}
};

/**
 * A field error wins when there is one, because an agent can act on it. The
 * engine's request id goes with any refusal, so the debugging tour can find it.
 */
function describe(err: unknown, fallback: string): string {
	if (!(err instanceof LyeveError)) return fallback;
	const message = err.fieldErrors[0]?.message || err.message || fallback;
	return err.requestId ? `${message} (request ${err.requestId})` : message;
}
