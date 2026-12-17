import { lyeve } from './lyeve';

/**
 * A review assignee is an engine user, not a content record.
 *
 * The newsroom's bylines live in `news_reporters`, which is content this app
 * declared. An assignment's `assignee_id` is a `sys_users` row, so the two sets
 * are unrelated. The review plugin accepts only an account of the request's
 * tenant as the assignee and answers 422 to any other id, the first admin
 * included, because a super admin belongs to no tenant.
 */
export interface EngineUser {
	id: string;
	email: string;
	roles: string[];
}

/** Bare array, no envelope. */
export async function listUsers(): Promise<EngineUser[]> {
	const rows = await lyeve.request<EngineUser[]>('admin', '/api/admin/users?limit=100');
	return Array.isArray(rows) ? rows : [];
}

/** The editor `pnpm run setup` creates, the account a review defaults to. */
export const DESK_EDITOR = 'desk.editor@newsroom.example';

/** The desk editor's account, or null when setup has not created it. */
export async function deskEditor(): Promise<EngineUser | null> {
	const q = new URLSearchParams({ q: DESK_EDITOR, limit: '25' });
	const rows = await lyeve.request<EngineUser[]>('admin', `/api/admin/users?${q}`);
	return (Array.isArray(rows) ? rows : []).find((u) => u.email === DESK_EDITOR) ?? null;
}

/** Labels an actor id from the stage log or the audit trail. */
export function userLabel(users: EngineUser[], id: string): string {
	return users.find((u) => u.id === id)?.email ?? shortId(id);
}

function shortId(id: string): string {
	return id && id !== '00000000-0000-0000-0000-000000000000' ? id.slice(0, 8) : 'system';
}
