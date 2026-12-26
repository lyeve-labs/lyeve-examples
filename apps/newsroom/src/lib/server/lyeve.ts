import { LyeveClient } from '#lib/lyeve/index.ts';
import * as env from '$app/env/private';

/**
 * The engine reads anonymously only through its delivery routes, for the types
 * a tenant marks for public delivery, and this app uses none of them. So the
 * credential lives here and never reaches the browser. Importing this module
 * from anything but server code is a build error in SvelteKit, which is exactly
 * the guard rail we want.
 */
export const lyeve = new LyeveClient({
	apiUrl: env.LYEVE_API_URL ?? 'http://localhost:4402',
	adminUrl: env.LYEVE_ADMIN_URL ?? 'http://localhost:4401',
	email: env.LYEVE_EMAIL ?? 'admin@lyeve.example',
	password: env.LYEVE_PASSWORD ?? 'Admin12345678'
});

export const STORIES = 'news_stories';
export const DESKS = 'news_desks';
export const REPORTERS = 'news_reporters';

/** The review definition this newsroom runs its stories through, created by `pnpm run setup`. */
export const REVIEW_NAME = 'Newsroom review';
