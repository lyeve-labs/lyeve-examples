/**
 * Vocabulary shared by the pages and the server code.
 *
 * Nothing here touches the engine, so it is safe to import from a component.
 * The engine enforces each list as the field's options on every write. The
 * moves between statuses are enforced here, because the engine image this
 * example runs on does not carry the transitions rule yet.
 */

export const TICKET_STATUSES = ['open', 'pending', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** Each status and the statuses a ticket may move to from it. */
export const STATUS_MOVES: Record<TicketStatus, readonly TicketStatus[]> = {
	open: ['pending'],
	pending: ['closed'],
	closed: ['open']
};

export const CATEGORIES = ['billing', 'account', 'bug', 'how_to'] as const;
export type Category = (typeof CATEGORIES)[number];

export const PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUS_LABEL: Record<TicketStatus, string> = {
	open: 'Open',
	pending: 'Waiting on customer',
	closed: 'Closed'
};

/** The button that makes the move, named for what the agent is doing. */
export const MOVE_LABEL: Record<TicketStatus, string> = {
	open: 'Reopen',
	pending: 'Wait on customer',
	closed: 'Close'
};

export const STATUS_STYLE: Record<TicketStatus, string> = {
	open: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
	pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
	closed: 'bg-slate-100 text-slate-600 ring-slate-500/20'
};

export const CATEGORY_LABEL: Record<Category, string> = {
	billing: 'Billing',
	account: 'Account',
	bug: 'Bug',
	how_to: 'How to'
};

export const PRIORITY_LABEL: Record<Priority, string> = {
	urgent: 'Urgent',
	high: 'High',
	normal: 'Normal',
	low: 'Low'
};

export const PRIORITY_STYLE: Record<Priority, string> = {
	urgent: 'bg-rose-50 text-rose-700 ring-rose-600/20',
	high: 'bg-orange-50 text-orange-700 ring-orange-600/20',
	normal: 'bg-sky-50 text-sky-700 ring-sky-600/20',
	low: 'bg-slate-100 text-slate-600 ring-slate-500/20'
};

export type ReplyRole = 'agent' | 'requester' | 'assistant';

export function isTicketStatus(value: unknown): value is TicketStatus {
	return typeof value === 'string' && (TICKET_STATUSES as readonly string[]).includes(value);
}

export function isCategory(value: unknown): value is Category {
	return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

export function isPriority(value: unknown): value is Priority {
	return typeof value === 'string' && (PRIORITIES as readonly string[]).includes(value);
}

export function canMove(from: TicketStatus, to: TicketStatus): boolean {
	return STATUS_MOVES[from].includes(to);
}

export function formatWhen(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return date.toLocaleString('en-US', {
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});
}
