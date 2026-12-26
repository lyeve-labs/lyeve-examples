/**
 * Every engine call the help desk makes.
 *
 * Tickets, replies and knowledge articles are ordinary content types. The
 * triage flow the setup publishes writes the category, the priority and a
 * draft reply back into them, so this file only reads what the flow left and
 * never calls a model itself.
 */
import {
	buildContentQuery,
	createContent,
	getContentBySlug,
	relationId,
	type ContentEntry,
	type ListOptions
} from '#lib/lyeve/index.ts';
import { ARTICLES, lyeve, REPLIES, TICKETS } from './lyeve';
import {
	TICKET_STATUSES,
	isCategory,
	isPriority,
	isTicketStatus,
	type Category,
	type Priority,
	type ReplyRole,
	type TicketStatus
} from '#lib/desk.ts';

/** The engine clamps a page to 25..200 rows, so 200 is the largest useful ask. */
const PAGE = 200;

interface TicketFields {
	title: string;
	slug: string;
	body?: string;
	status?: string;
	category?: string | null;
	priority?: string | null;
	requester_name?: string;
	requester_email?: string;
	triaged_at?: string | null;
}

interface ReplyFields {
	title: string;
	slug: string;
	body?: string;
	author_name?: string;
	author_role?: string;
	state?: string;
	sources?: string | null;
}

interface ArticleFields {
	title: string;
	slug: string;
	body?: string;
	category?: string;
}

export interface Ticket {
	id: string;
	slug: string;
	subject: string;
	body: string;
	status: TicketStatus;
	category: Category | null;
	priority: Priority | null;
	requesterName: string;
	requesterEmail: string;
	triagedAt: string | null;
	openedAt: string;
}

export interface Reply {
	id: string;
	slug: string;
	subject: string;
	body: string;
	authorName: string;
	role: ReplyRole;
	draft: boolean;
	sources: string;
	sentAt: string;
}

export interface Article {
	id: string;
	slug: string;
	title: string;
	body: string;
	category: Category | null;
}

export interface NewTicket {
	subject: string;
	body: string;
	requesterName: string;
	requesterEmail: string;
}

export type Inbox = Record<TicketStatus, Ticket[]>;

/**
 * Reads every row a filter matches, oldest first, a page at a time.
 *
 * The shared client's list helper sends no sort, so the query is built here
 * with `sort=created_at`. A list response is a bare array with no total, so
 * the end of the data is a short page.
 */
async function readAll<T>(schema: string, filters?: ListOptions['filters']): Promise<ContentEntry<T>[]> {
	const rows: ContentEntry<T>[] = [];
	for (let offset = 0; ; offset += PAGE) {
		const query = buildContentQuery({ limit: PAGE, offset, filters });
		const page = await lyeve.request<ContentEntry<T>[]>(
			'api',
			`/api/v1/content/${schema}?${query}&sort=created_at`
		);
		rows.push(...page);
		if (page.length < PAGE) return rows;
	}
}

/** Loads the desk one status at a time, each queue oldest first. */
export async function loadInbox(): Promise<Inbox> {
	const pages = await Promise.all(
		TICKET_STATUSES.map((status) => readAll<TicketFields>(TICKETS, { status }))
	);
	const inbox = {} as Inbox;
	TICKET_STATUSES.forEach((status, i) => {
		inbox[status] = pages[i].map(toTicket);
	});
	return inbox;
}

/**
 * Counts the sent replies and the drafts waiting per ticket in one pass.
 *
 * There is no count route, so the replies are read and grouped here.
 */
export async function loadReplyCounts(): Promise<Record<string, { sent: number; drafts: number }>> {
	const counts: Record<string, { sent: number; drafts: number }> = {};
	for (const row of await readAll<ReplyFields>(REPLIES)) {
		const ticketId = relationId(row.data, 'ticket');
		if (!ticketId) continue;
		const c = (counts[ticketId] ??= { sent: 0, drafts: 0 });
		if (row.data.state === 'draft') c.drafts++;
		else c.sent++;
	}
	return counts;
}

export async function loadTicket(slug: string): Promise<Ticket | null> {
	const row = await getContentBySlug<TicketFields>(lyeve, TICKETS, slug);
	return row ? toTicket(row) : null;
}

/** A ticket's replies and drafts, in the order they were written. */
export async function loadThread(ticketId: string): Promise<Reply[]> {
	const rows = await readAll<ReplyFields>(REPLIES, { ticket_id: ticketId });
	return rows.map(toReply);
}

export async function loadArticles(): Promise<Article[]> {
	const rows = await readAll<ArticleFields>(ARTICLES);
	return rows.map((row) => ({
		id: row.id,
		slug: row.data.slug,
		title: row.data.title,
		body: row.data.body ?? '',
		category: isCategory(row.data.category) ? row.data.category : null
	}));
}

/**
 * Opens a ticket from the public form.
 *
 * Category and priority are left empty on purpose. Writing the ticket starts
 * the triage flow, which fills both and drafts a reply.
 */
export async function createTicket(input: NewTicket): Promise<string> {
	const slug = uniqueSlug(input.subject);
	await createContent(lyeve, {
		schema: TICKETS,
		slug,
		title: input.subject,
		body: {
			slug,
			body: input.body,
			status: 'open',
			requester_name: input.requesterName,
			requester_email: input.requesterEmail
		}
	});
	return slug;
}

export async function addReply(
	ticket: Ticket,
	input: { body: string; authorName: string; role: 'agent' | 'requester' }
): Promise<void> {
	const slug = uniqueSlug(`${ticket.slug}-reply`);
	await createContent(lyeve, {
		schema: REPLIES,
		slug,
		title: `Re: ${ticket.subject}`.slice(0, 200),
		body: {
			slug,
			body: input.body,
			author_name: input.authorName,
			author_role: input.role,
			state: 'sent',
			// Written under the field name, read back as ticket_id.
			ticket: ticket.id
		}
	});
}

/**
 * Sends a draft the assistant wrote, as the agent who reviewed it.
 *
 * The agent may have edited the text, so the reply is rewritten whole: an
 * admin edit replaces the body rather than merging it. The reply keeps its id
 * and its sources, and its author becomes the person who sent it.
 */
export async function sendDraft(
	ticket: Ticket,
	draft: Reply,
	input: { body: string; authorName: string }
): Promise<void> {
	const body: Record<string, unknown> = {
		title: draft.subject,
		slug: draft.slug,
		body: input.body,
		author_name: input.authorName,
		author_role: 'agent',
		state: 'sent',
		ticket: ticket.id
	};
	if (draft.sources) body.sources = draft.sources;

	await lyeve.request('admin', `/api/admin/content/${draft.id}`, {
		method: 'PUT',
		body: JSON.stringify({ title: draft.subject, slug: draft.slug, body })
	});
}

/**
 * Moves a ticket to another status. The caller checks the move first.
 *
 * The whole field set goes back on every edit, because the body is replaced
 * rather than merged, and that includes what the triage flow wrote.
 */
export async function setTicketStatus(ticket: Ticket, status: TicketStatus): Promise<void> {
	const body: Record<string, unknown> = {
		title: ticket.subject,
		slug: ticket.slug,
		body: ticket.body,
		status,
		requester_name: ticket.requesterName,
		requester_email: ticket.requesterEmail
	};
	if (ticket.category) body.category = ticket.category;
	if (ticket.priority) body.priority = ticket.priority;
	if (ticket.triagedAt) body.triaged_at = ticket.triagedAt;

	await lyeve.request('admin', `/api/admin/content/${ticket.id}`, {
		method: 'PUT',
		body: JSON.stringify({ title: ticket.subject, slug: ticket.slug, body })
	});
}

function toTicket(row: ContentEntry<TicketFields>): Ticket {
	const d = row.data;
	return {
		id: row.id,
		slug: d.slug,
		subject: d.title,
		body: d.body ?? '',
		status: isTicketStatus(d.status) ? d.status : 'open',
		category: isCategory(d.category) ? d.category : null,
		priority: isPriority(d.priority) ? d.priority : null,
		requesterName: d.requester_name ?? 'Unknown sender',
		requesterEmail: d.requester_email ?? '',
		triagedAt: d.triaged_at || null,
		openedAt: row.created_at
	};
}

function toReply(row: ContentEntry<ReplyFields>): Reply {
	const d = row.data;
	const role: ReplyRole =
		d.author_role === 'requester' || d.author_role === 'assistant' ? d.author_role : 'agent';
	return {
		id: row.id,
		slug: d.slug,
		subject: d.title,
		body: d.body ?? '',
		authorName: d.author_name ?? 'Support',
		role,
		draft: d.state === 'draft',
		sources: d.sources ?? '',
		sentAt: row.created_at
	};
}

/**
 * Slugs are unique per tenant across every content type, and every example in
 * this repository shares one tenant. The prefix keeps the desk clear of the
 * other apps and the suffix keeps two tickets with one subject apart.
 */
function uniqueSlug(subject: string): string {
	const base =
		subject
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 60) || 'ticket';
	const prefixed = base.startsWith('ops-') ? base : `ops-${base}`;
	return `${prefixed}-${crypto.randomUUID().slice(0, 8)}`;
}
