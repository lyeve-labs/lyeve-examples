import { LyeveClient } from '#lib/lyeve/index.ts';
import * as env from '$app/env/private';

/**
 * The console searches through the admin route, which needs a credential, so
 * every query on every page in this app is made by this process with this
 * credential. The engine also answers anonymous searches on its public search
 * route, but only for the types a tenant lists as public, and this app uses
 * none of them.
 */
export const lyeve = new LyeveClient({
	apiUrl: env.LYEVE_API_URL ?? 'http://localhost:4402',
	adminUrl: env.LYEVE_ADMIN_URL ?? 'http://localhost:4401',
	email: env.LYEVE_EMAIL ?? 'admin@lyeve.example',
	password: env.LYEVE_PASSWORD ?? 'Admin12345678'
});

export const ARTICLES = 'kb_articles';
export const CATEGORIES = 'kb_categories';
