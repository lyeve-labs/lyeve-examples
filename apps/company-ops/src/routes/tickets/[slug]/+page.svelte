<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import {
		CATEGORY_LABEL,
		MOVE_LABEL,
		PRIORITY_LABEL,
		PRIORITY_STYLE,
		STATUS_LABEL,
		STATUS_MOVES,
		STATUS_STYLE,
		formatWhen
	} from '#lib/desk.ts';

	let { data, form } = $props();
	const ticket = $derived(data.ticket);

	// Triage and the draft are written by flows on the engine after the ticket
	// is saved. While they are due, the page asks its own server again, which
	// reads the engine. The browser never talks to the engine.
	$effect(() => {
		if (!data.waiting) return;
		const timer = setInterval(() => invalidateAll(), 4000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head><title>{ticket.subject}</title></svelte:head>

<a href="/" class="text-sm text-slate-500 hover:underline">&larr; Inbox</a>

<div class="mt-6 flex flex-wrap items-center gap-2">
	<span
		class="rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset {STATUS_STYLE[
			ticket.status
		]}"
	>
		{STATUS_LABEL[ticket.status]}
	</span>
	{#if ticket.priority}
		<span
			class="rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset {PRIORITY_STYLE[
				ticket.priority
			]}"
		>
			{PRIORITY_LABEL[ticket.priority]}
		</span>
	{/if}
	{#if ticket.category}
		<span class="rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200 ring-inset">
			{CATEGORY_LABEL[ticket.category]}
		</span>
	{/if}
</div>

<h1 class="mt-2 text-2xl font-semibold tracking-tight">{ticket.subject}</h1>
<p class="mt-1 text-sm text-slate-500">
	{ticket.requesterName}{#if ticket.requesterEmail}&nbsp;&lt;{ticket.requesterEmail}&gt;{/if}, opened
	{formatWhen(ticket.openedAt)}
</p>

<div class="mt-4 rounded-md bg-violet-50 px-4 py-3 text-sm text-violet-800 ring-1 ring-violet-600/20">
	{#if !ticket.category && data.waiting}
		The assistant is reading this ticket to choose its category and priority.
	{:else if !ticket.category}
		Not triaged. The triage run did not finish, and error tracking holds the reason.
	{:else if ticket.triagedAt && data.waiting}
		Triaged {formatWhen(ticket.triagedAt)}. The assistant is drafting a reply from the knowledge
		base.
	{:else if ticket.triagedAt}
		Category and priority chosen by the assistant, {formatWhen(ticket.triagedAt)}.
	{:else}
		Category and priority set by the team.
	{/if}
</div>

<form method="POST" action="?/status" class="mt-5 flex flex-wrap items-center gap-2">
	<span class="text-sm text-slate-500">Move to</span>
	{#each STATUS_MOVES[ticket.status] as status (status)}
		<button
			name="status"
			value={status}
			class="rounded-md bg-white px-3 py-1.5 text-sm ring-1 ring-slate-200 hover:text-slate-900"
		>
			{MOVE_LABEL[status]}
		</button>
	{/each}
</form>
{#if form?.statusError}
	<p class="mt-2 text-sm text-rose-600" role="alert">{form.statusError}</p>
{/if}

<section class="mt-8 space-y-4">
	<article class="rounded-lg bg-white p-5 ring-1 ring-slate-200">
		<p class="text-sm font-medium">{ticket.requesterName}</p>
		<div class="mt-2 leading-relaxed whitespace-pre-line text-slate-700">{ticket.body}</div>
	</article>

	{#each data.replies as reply (reply.id)}
		<article
			class="rounded-lg p-5 ring-1 {reply.role === 'requester'
				? 'bg-white ring-slate-200'
				: 'bg-sky-50 ring-sky-100'}"
		>
			<p class="flex flex-wrap items-baseline gap-2 text-sm">
				<span class="font-medium">{reply.authorName}</span>
				<span class="text-xs text-slate-500">
					{reply.role === 'requester' ? 'Customer' : 'Support'}, {formatWhen(reply.sentAt)}
				</span>
			</p>
			<div class="mt-2 leading-relaxed whitespace-pre-line text-slate-700">{reply.body}</div>
			{#if reply.sources}
				<p class="mt-3 text-xs text-slate-500">Drafted from: {reply.sources}</p>
			{/if}
		</article>
	{/each}
</section>

{#each data.drafts as draft (draft.id)}
	<form
		method="POST"
		action="?/send"
		class="mt-8 rounded-lg bg-violet-50 p-5 ring-1 ring-violet-600/20"
	>
		<input type="hidden" name="draft_id" value={draft.id} />
		<h2 class="font-medium">Draft reply</h2>
		<p class="mt-1 text-sm text-slate-600">
			Written by the assistant from: {draft.sources || 'no article'}. Only the team sees it, and it
			joins the thread when a person sends it.
		</p>

		<label class="mt-4 block text-sm">
			<span class="text-slate-600">Message</span>
			<textarea
				name="body"
				rows="6"
				required
				maxlength="4000"
				class="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 outline-none focus:border-slate-900"
				>{form?.sendError ? (form?.body ?? draft.body) : draft.body}</textarea
			>
		</label>

		<label class="mt-3 block text-sm sm:w-72">
			<span class="text-slate-600">Sent by</span>
			<input
				name="author_name"
				value={form?.sendError ? (form?.authorName ?? '') : ''}
				required
				maxlength="80"
				class="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 outline-none focus:border-slate-900"
			/>
		</label>

		{#if form?.sendError}
			<p class="mt-2 text-sm text-rose-600" role="alert">{form.sendError}</p>
		{/if}

		<button
			class="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
		>
			Send reply
		</button>
	</form>
{/each}
{#if form?.sent}
	<p class="mt-4 text-sm text-emerald-700" role="status">The reply was sent to the thread.</p>
{/if}

<form method="POST" action="?/reply" class="mt-8 rounded-lg bg-white p-5 ring-1 ring-slate-200">
	<h2 class="font-medium">Add a reply</h2>

	<div class="mt-4 grid gap-3 sm:grid-cols-2">
		<label class="text-sm">
			<span class="text-slate-600">Name</span>
			<input
				name="author_name"
				value={form?.replyError ? (form?.authorName ?? '') : ''}
				required
				maxlength="80"
				class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-slate-900"
			/>
		</label>

		<fieldset class="text-sm">
			<legend class="text-slate-600">Replying as</legend>
			<div class="mt-2 flex gap-4">
				<label class="flex items-center gap-2">
					<input type="radio" name="role" value="agent" checked />
					Support
				</label>
				<label class="flex items-center gap-2">
					<input type="radio" name="role" value="requester" />
					Customer
				</label>
			</div>
		</fieldset>
	</div>

	<label class="mt-3 block text-sm">
		<span class="text-slate-600">Message</span>
		<textarea
			name="body"
			rows="5"
			required
			maxlength="4000"
			class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-slate-900"
			>{form?.replyError ? (form?.body ?? '') : ''}</textarea
		>
	</label>

	{#if form?.replyError}
		<p class="mt-2 text-sm text-rose-600" role="alert">{form.replyError}</p>
	{/if}
	{#if form?.replied}
		<p class="mt-2 text-sm text-emerald-700" role="status">Reply added to the thread.</p>
	{/if}

	<button
		class="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
	>
		Add reply
	</button>
</form>
