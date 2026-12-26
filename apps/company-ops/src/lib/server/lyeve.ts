import { LyeveClient } from '#lib/lyeve/index.ts';
import * as env from '$app/env/private';

/**
 * The credential lives here and never reaches the browser. Importing this
 * module from anything but server code is a build error in SvelteKit.
 */
export const lyeve = new LyeveClient({
	apiUrl: env.LYEVE_API_URL ?? 'http://localhost:4402',
	adminUrl: env.LYEVE_ADMIN_URL ?? 'http://localhost:4401',
	email: env.LYEVE_EMAIL ?? 'admin@lyeve.example',
	password: env.LYEVE_PASSWORD ?? 'Admin12345678'
});

export const TICKETS = 'ops_tickets';
export const REPLIES = 'ops_replies';
export const ARTICLES = 'ops_articles';
