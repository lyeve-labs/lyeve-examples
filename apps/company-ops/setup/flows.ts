/**
 * The three flows the setup publishes, written with the flow plugin's own node
 * types and nothing in the app. `GET /api/admin/flows/catalog/llm` on the
 * engine describes every type used here.
 */

export const TRIAGE_SLUG = 'ops-ticket-triage';
export const DRAFT_SLUG = 'ops-ticket-draft';

const ticketText = 'Subject: {{ trigger.data.title }}\n\n{{ trigger.data.body }}';

// An event flow runs as a task of the engine's worker pool, which ends every
// task after 30 seconds whatever the flow's own timeout says. Two classify
// calls fit in that. A completion on a small local model may not, so the
// draft is a second flow started without waiting, which runs on its own
// timeout.
/**
 * Runs when a ticket is written. Two classify calls choose the category and
 * the priority, both are written back to the ticket with the time, and the
 * draft flow is started for it.
 */
export const triageFlow = {
	version: 1,
	name: 'Ticket triage',
	slug: TRIAGE_SLUG,
	description: 'Chooses a new ticket\'s category and priority.',
	trigger: {
		type: 'trigger.event',
		position: { x: 0, y: 160 },
		config: {
			kind: 'content',
			event: 'after_create',
			schema: 'ops_tickets',
			// A ticket written with a category, as a seeded one is, needs no
			// triage, so a rerun of the seed starts no run.
			filter: "trigger.data.category not in ['billing', 'account', 'bug', 'how_to']"
		}
	},
	settings: { timeout: '30s', step_timeout: '30s', on_error: 'stop' },
	nodes: [
		{
			id: 'category',
			type: 'ai.classify',
			name: 'Choose a category',
			position: { x: 240, y: 60 },
			config: {
				// The labels are bare words, so the input says what each one covers.
				input:
					'Which team handles this ticket? billing: invoices, charges, plans and refunds. account: signing in, passwords, two-step sign-in, people and ownership. bug: something in the app that is broken. how_to: how to use a feature.\n\n' +
					ticketText,
				labels: ['billing', 'account', 'bug', 'how_to']
			}
		},
		{
			id: 'priority',
			type: 'ai.classify',
			name: 'Choose a priority',
			position: { x: 240, y: 260 },
			config: {
				input: `How urgent is this support ticket for the customer's business?\n\n${ticketText}`,
				labels: ['urgent', 'high', 'normal', 'low']
			}
		},
		{
			id: 'save_triage',
			type: 'content.upsert',
			name: 'Write category and priority',
			position: { x: 520, y: 160 },
			config: {
				schema: 'ops_tickets',
				id: '{{ trigger.record_id }}',
				data: {
					category: '{{ nodes.category.output.label }}',
					priority: '{{ nodes.priority.output.label }}',
					triaged_at: '{{ now() }}'
				}
			}
		},
		{
			id: 'start_draft',
			type: 'flow.call',
			name: 'Start the draft',
			position: { x: 780, y: 160 },
			config: {
				flow: DRAFT_SLUG,
				wait: false,
				input: {
					id: '{{ trigger.record_id }}',
					title: '{{ trigger.data.title }}',
					body: '{{ trigger.data.body }}',
					requester_name: '{{ trigger.data.requester_name }}',
					category: '{{ nodes.category.output.label }}'
				}
			}
		}
	],
	edges: [
		{ from: 'category', to: 'save_triage' },
		{ from: 'priority', to: 'save_triage' },
		{ from: 'save_triage', to: 'start_draft' }
	]
};

/**
 * Started by triage for one ticket, which arrives as the trigger body. It
 * loads the articles of the ticket's category, drafts a reply from them and
 * stores it as a reply nobody has sent. An admin can also run it by hand.
 */
export const draftFlow = {
	version: 1,
	name: 'Draft a reply',
	slug: DRAFT_SLUG,
	description: 'Drafts a reply to a triaged ticket from the knowledge articles of its category.',
	trigger: { type: 'trigger.manual', position: { x: 0, y: 100 } },
	settings: { timeout: '2m', step_timeout: '1m', on_error: 'stop' },
	nodes: [
		{
			id: 'articles',
			type: 'content.query',
			name: 'Load the articles of its category',
			position: { x: 240, y: 100 },
			config: {
				schema: 'ops_articles',
				filters: { category: '{{ trigger.body.category }}' },
				fields: ['title', 'body'],
				limit: 5
			}
		},
		{
			id: 'draft',
			type: 'ai.complete',
			name: 'Draft a reply',
			position: { x: 500, y: 100 },
			config: {
				system:
					'You write replies for the Quillwren support team to its customers. Answer only from the articles, and promise nothing they do not offer. When they do not answer the question, say what the team will check. Write only the message: no subject line, no greeting and no signature, at most 100 words.',
				prompt:
					'Articles:\n\n{{ join(map(input, "## " + #.title + "\\n" + #.body), "\\n\\n") }}\n\nTicket from {{ trigger.body.requester_name }}:\n\nSubject: {{ trigger.body.title }}\n\n{{ trigger.body.body }}\n\nWrite the reply body only, with no subject line, greeting or signature.',
				max_tokens: 180,
				temperature: 0.2
			}
		},
		{
			id: 'save_draft',
			type: 'content.upsert',
			name: 'Keep the reply as a draft',
			position: { x: 760, y: 100 },
			config: {
				schema: 'ops_replies',
				data: {
					title: 'Re: {{ trigger.body.title }}',
					slug: 'ops-draft-{{ uuid() }}',
					body: '{{ trim(input.text) }}',
					author_name: 'Quillwren assistant',
					author_role: 'assistant',
					state: 'draft',
					sources: '{{ join(map(nodes.articles.output, #.title), ", ") }}',
					ticket: '{{ trigger.body.id }}'
				}
			}
		}
	],
	edges: [
		{ from: 'articles', to: 'draft' },
		{ from: 'draft', to: 'save_draft' }
	]
};

/**
 * Files every failed triage or draft run with error tracking, so a ticket
 * the model never read shows up as an error event naming the run.
 */
export const failureFlow = {
	version: 1,
	name: 'Report failed triage',
	slug: 'ops-triage-failures',
	description: 'Records a failed triage or draft run as an error tracking event.',
	trigger: {
		type: 'trigger.event',
		position: { x: 0, y: 100 },
		config: {
			kind: 'system',
			name: 'flow.run_failed',
			filter: "trigger.data.flow_slug in ['" + TRIAGE_SLUG + "', '" + DRAFT_SLUG + "']"
		}
	},
	nodes: [
		{
			id: 'capture',
			type: 'error_tracking.capture',
			name: 'File the failure',
			position: { x: 280, y: 100 },
			config: {
				level: 'ERROR',
				source: '{{ trigger.data.flow_slug }}',
				message: '{{ trigger.data.flow_slug }} failed at {{ trigger.data.node_id }}: {{ trigger.data.error }}',
				context: {
					run_id: '{{ trigger.data.run_id }}',
					node: '{{ trigger.data.node_id }}',
					error: '{{ trigger.data.error }}'
				},
				tags: { flow: '{{ trigger.data.flow_slug }}' }
			}
		}
	],
	edges: []
};
