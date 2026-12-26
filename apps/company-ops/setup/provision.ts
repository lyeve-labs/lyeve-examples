/**
 * Sets up Quillwren's help desk: the content types, the seed, the AI provider
 * and the flows that triage a new ticket and draft its reply.
 *
 * Safe to run more than once. Applying a schema that exists is accepted,
 * each seed record is written only when its slug is missing, the provider is
 * left as it is unless this app's .env names one, and each flow's draft is
 * replaced and published again.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lyeveFromEnv, applySchemas, belongsTo, getContentBySlug, createContent, LyeveError } from '../src/lib/lyeve/index.ts';
import { articles, tickets } from './seed.ts';
import { draftFlow, failureFlow, triageFlow, TRIAGE_SLUG } from './flows.ts';

// `pnpm run setup` and a root `make setup` read the same two files: this
// app's .env, which holds the provider, then the root .env that `make up`
// writes. A value already in the environment wins, and so does the first file
// that sets it.
for (const file of ['../.env', '../../../.env']) {
	const path = fileURLToPath(new URL(file, import.meta.url));
	if (existsSync(path)) process.loadEnvFile(path);
}

const client = lyeveFromEnv();

const TICKETS = 'ops_tickets';
const REPLIES = 'ops_replies';
const ARTICLES = 'ops_articles';

const CATEGORIES = ['billing', 'account', 'bug', 'how_to'];

// Ten tickets a minute at three calls each.
const AI_CALLS_PER_MINUTE = 30;

// A relation emits a foreign key against its target's table, so tickets come
// before the replies that point at them.
await applySchemas(client, [
	{
		name: ARTICLES,
		display_name: 'Knowledge Articles',
		fields: [
			{ name: 'title', field_type: 'text', required: true },
			{ name: 'slug', field_type: 'text', required: true, indexed: true },
			{ name: 'body', field_type: 'text' },
			// The triage flow loads the articles of the category it chose.
			{ name: 'category', field_type: 'text', options: CATEGORIES, indexed: true }
		]
	},
	{
		name: TICKETS,
		display_name: 'Support Tickets',
		fields: [
			{ name: 'title', field_type: 'text', required: true },
			{ name: 'slug', field_type: 'text', required: true, indexed: true },
			{ name: 'body', field_type: 'text' },
			// The options are enforced by the engine on every write. Which
			// status may follow which is enforced by the app, see src/lib/desk.ts.
			{ name: 'status', field_type: 'text', options: ['open', 'pending', 'closed'], indexed: true },
			// Empty until the triage flow fills them.
			{ name: 'category', field_type: 'text', options: CATEGORIES, indexed: true },
			{ name: 'priority', field_type: 'text', options: ['urgent', 'high', 'normal', 'low'] },
			{ name: 'requester_name', field_type: 'text' },
			// Plain text, not the email type: an email column carries a CHECK on
			// Postgres that the admin write's mirror can fail silently. The form
			// checks the address before it writes.
			{ name: 'requester_email', field_type: 'text' },
			{ name: 'triaged_at', field_type: 'datetime' }
		]
	},
	{
		name: REPLIES,
		display_name: 'Ticket Replies',
		fields: [
			{ name: 'title', field_type: 'text', required: true },
			{ name: 'slug', field_type: 'text', required: true, indexed: true },
			{ name: 'body', field_type: 'text' },
			{ name: 'author_name', field_type: 'text' },
			{ name: 'author_role', field_type: 'text', options: ['agent', 'requester', 'assistant'] },
			// A draft is what the assistant wrote and nobody has sent yet.
			{ name: 'state', field_type: 'text', options: ['draft', 'sent'], indexed: true },
			// The titles of the knowledge articles a draft was written from.
			{ name: 'sources', field_type: 'text' },
			belongsTo('ticket', TICKETS)
		]
	}
]);
console.log('content types ready');

// Each record is looked up by its slug before it is written, so a run that
// stopped partway carries on where it stopped. A seeded ticket carries its
// category, and the triage flow skips a ticket written with one, so seeding
// starts no run even when the flows are published.
const added = { articles: 0, tickets: 0, replies: 0 };
for (const article of articles) {
	if (await getContentBySlug(client, ARTICLES, article.slug)) continue;
	await createContent(client, {
		schema: ARTICLES,
		slug: article.slug,
		title: article.title,
		body: { slug: article.slug, body: article.body, category: article.category }
	});
	added.articles++;
}

for (const ticket of tickets) {
	let id = (await getContentBySlug(client, TICKETS, ticket.slug))?.id;
	if (!id) {
		({ id } = await createContent(client, {
			schema: TICKETS,
			slug: ticket.slug,
			title: ticket.subject,
			body: {
				slug: ticket.slug,
				body: ticket.body,
				status: ticket.status,
				category: ticket.category,
				priority: ticket.priority,
				requester_name: ticket.name,
				requester_email: ticket.email
			}
		}));
		added.tickets++;
	}
	// One at a time, so the thread reads in the order it happened.
	for (const [i, reply] of ticket.replies.entries()) {
		const slug = `${ticket.slug}-r${i + 1}`;
		if (await getContentBySlug(client, REPLIES, slug)) continue;
		await createContent(client, {
			schema: REPLIES,
			slug,
			title: `Re: ${ticket.subject}`.slice(0, 200),
			body: {
				slug,
				body: reply.body,
				author_name: reply.author,
				author_role: reply.role,
				state: 'sent',
				ticket: id
			}
		});
		added.replies++;
	}
}
console.log(`seed: added ${added.articles} articles, ${added.tickets} tickets and ${added.replies} replies`);

await configureProvider();
await publishFlow(triageFlow);
await publishFlow(draftFlow);
await publishFlow(failureFlow);
console.log(`flows published: a new ticket now starts ${TRIAGE_SLUG}`);

/**
 * Points the AI plugin at an OpenAI-compatible endpoint. Without settings it
 * is the local model the README starts, which needs no key. The free tier
 * holds one provider per tenant, so the row is found by name and updated
 * rather than added again. A row that exists is updated only when this app's
 * .env names a provider, so a rerun keeps one set in the console.
 */
async function configureProvider(): Promise<void> {
	const named = ['AI_BASE_URL', 'AI_MODEL', 'AI_API_KEY', 'AI_ALLOW_PRIVATE'].some((key) => process.env[key]);
	const baseUrl = process.env.AI_BASE_URL || 'http://localhost:11434/v1';
	const row = {
		name: 'company-ops',
		kind: 'openai_compatible',
		base_url: baseUrl,
		default_model: process.env.AI_MODEL || 'qwen2.5:3b',
		// An empty key keeps the one the row holds.
		api_key: process.env.AI_API_KEY ?? '',
		// A provider on a loopback or private address is refused unless a
		// super admin allows it on the row, which is how a local model is
		// reached. A hosted provider can set this to false.
		allow_private: process.env.AI_ALLOW_PRIVATE !== 'false',
		// The public form costs three model calls a ticket. The provider
		// refuses a call past this many in a minute, so a flood of tickets
		// fails triage instead of spending on the model.
		rate_limit_rpm: AI_CALLS_PER_MINUTE,
		enabled: true,
		priority: 0,
		modalities: ['text']
	};

	const list = await client.request<{ data: { id: string; name: string }[] }>('admin', '/api/admin/ai/providers');
	const ours = list.data.find((p) => p.name === row.name);
	if (ours && !named) {
		console.log('AI provider kept as it is: this app\'s .env names none');
		return;
	}
	if (ours) {
		await client.request('admin', `/api/admin/ai/providers/${ours.id}`, { method: 'PUT', body: JSON.stringify(row) });
		console.log(`AI provider updated: ${baseUrl} ${row.default_model}`);
		return;
	}
	try {
		await client.request('admin', '/api/admin/ai/providers', { method: 'POST', body: JSON.stringify(row) });
		console.log(`AI provider added: ${baseUrl} ${row.default_model}`);
	} catch (err) {
		// The free tier's one provider is taken by a row this script did not
		// write. The flows use the tenant's provider whatever its name.
		if (err instanceof LyeveError && err.status === 402) {
			console.log(`the tenant already holds its one provider (${list.data.map((p) => p.name).join(', ')}), so it is used as it is`);
			return;
		}
		throw err;
	}
}

/** Creates the flow or replaces its draft, then publishes it. */
async function publishFlow(definition: { slug: string; name: string }): Promise<void> {
	const flows = await client.request<{ data: { id: string; slug: string }[] }>('admin', '/api/admin/flows?limit=100');
	let id = flows.data.find((f) => f.slug === definition.slug)?.id;
	const body = JSON.stringify({ name: definition.name, slug: definition.slug, definition });
	if (id) {
		await client.request('admin', `/api/admin/flows/${id}`, { method: 'PUT', body });
	} else {
		id = (await client.request<{ id: string }>('admin', '/api/admin/flows', { method: 'POST', body })).id;
	}
	await client.request('admin', `/api/admin/flows/${id}/publish`, { method: 'POST' });
}
