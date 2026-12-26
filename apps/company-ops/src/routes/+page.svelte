<script lang="ts">
	import {
		CATEGORY_LABEL,
		PRIORITY_LABEL,
		PRIORITY_STYLE,
		STATUS_LABEL,
		TICKET_STATUSES,
		formatWhen
	} from '#lib/desk.ts';

	let { data } = $props();
</script>

<svelte:head><title>Inbox</title></svelte:head>

<div class="flex items-baseline justify-between">
	<h1 class="text-2xl font-semibold tracking-tight">Inbox</h1>
	<p class="text-sm text-slate-500">Oldest first</p>
</div>

<nav class="mt-6 flex flex-wrap gap-2">
	{#each TICKET_STATUSES as status (status)}
		<a
			href="/?view={status}"
			class="rounded-full px-3 py-1.5 text-sm {data.view === status
				? 'bg-slate-900 text-white'
				: 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900'}"
		>
			{STATUS_LABEL[status]}
			<span class="ml-1 tabular-nums opacity-70">{data.counts[status]}</span>
		</a>
	{/each}
</nav>

{#if data.tickets.length === 0}
	<p class="mt-10 text-slate-500">
		No tickets here. Run <code class="rounded bg-slate-200 px-1.5 py-0.5">pnpm run setup</code> to
		provision the desk, or open a ticket.
	</p>
{:else}
	<ul class="mt-6 divide-y divide-slate-200 overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
		{#each data.tickets as ticket (ticket.id)}
			<li class="px-5 py-4">
				<div class="flex flex-wrap items-center gap-2">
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
					{:else}
						<span class="rounded-full bg-violet-50 px-2 py-0.5 text-xs text-violet-700 ring-1 ring-violet-600/20 ring-inset">
							Waiting for triage
						</span>
					{/if}
					{#if ticket.drafts > 0}
						<span class="rounded-full bg-violet-50 px-2 py-0.5 text-xs text-violet-700 ring-1 ring-violet-600/20 ring-inset">
							Draft ready
						</span>
					{/if}
					<span class="ml-auto text-xs text-slate-500">{formatWhen(ticket.openedAt)}</span>
				</div>

				<h2 class="mt-2 font-medium">
					<a href="/tickets/{ticket.slug}" class="hover:underline">{ticket.subject}</a>
				</h2>
				<p class="mt-1 text-sm text-slate-500">
					{ticket.requesterName}{#if ticket.replies > 0}, {ticket.replies}
						{ticket.replies === 1 ? 'reply' : 'replies'}{/if}
				</p>
			</li>
		{/each}
	</ul>
{/if}
