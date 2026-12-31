<script lang="ts">
	let { data } = $props();

	const filters = $derived([
		{ label: `All (${data.total})`, href: '/desk', active: data.status === null },
		...data.counts.map((c) => ({
			label: `${c.status} (${c.count})`,
			href: `/desk?status=${c.status}`,
			active: data.status === c.status
		}))
	]);

	function badge(status: string): string {
		if (status === 'published') return 'bg-emerald-100 text-emerald-900';
		if (status === 'archived') return 'bg-slate-200 text-slate-700';
		return 'bg-amber-100 text-amber-900';
	}
</script>

<svelte:head><title>The desk</title></svelte:head>

<div class="flex items-baseline justify-between">
	<h1 class="font-serif text-2xl font-bold tracking-tight">The desk</h1>
	<p class="text-sm text-slate-500">
		<code class="text-xs">GET /api/admin/content?schema=news_stories</code>
	</p>
</div>

<nav class="mt-5 flex flex-wrap gap-2 text-sm">
	{#each filters as filter (filter.href)}
		<a
			href={filter.href}
			class="rounded-full border px-3 py-1 capitalize {filter.active
				? 'border-slate-900 bg-slate-900 text-white'
				: 'border-slate-300 text-slate-600 hover:border-slate-500'}"
		>
			{filter.label}
		</a>
	{/each}
</nav>

<div class="mt-6 overflow-x-auto">
	<table class="w-full min-w-[52rem] text-left text-sm">
		<thead class="border-b border-slate-300 text-xs uppercase tracking-wide text-slate-500">
			<tr>
				<th class="py-2 pr-4 font-medium">Story</th>
				<th class="py-2 pr-4 font-medium">Status</th>
				<th class="py-2 pr-4 font-medium">Review</th>
				<th class="py-2 pr-4 font-medium">Rev</th>
				<th class="py-2 font-medium">Updated</th>
			</tr>
		</thead>
		<tbody class="divide-y divide-slate-200">
			{#each data.rows as story (story.id)}
				<tr>
					<td class="py-3 pr-4">
						<a href="/desk/{story.id}" class="font-medium hover:underline">{story.title}</a>
						{#if story.standfirst}
							<p class="mt-0.5 max-w-md text-xs text-slate-500">{story.standfirst}</p>
						{/if}
						{#if story.embargo && story.status === 'draft'}
							<p class="mt-0.5 text-xs text-slate-500">
								Embargoed until {new Date(story.embargo).toLocaleString()}
							</p>
						{/if}
					</td>
					<td class="py-3 pr-4">
						<span class="rounded px-2 py-0.5 text-xs capitalize {badge(story.status)}">
							{story.status}
						</span>
					</td>
					<td class="py-3 pr-4 text-slate-600">
						{#if story.review}
							{story.review.status.replace('_', ' ')}
						{:else}
							<span class="text-slate-400">not submitted</span>
						{/if}
					</td>
					<td class="py-3 pr-4 text-slate-500">{story.revision}</td>
					<td class="py-3 text-slate-500">{new Date(story.updatedAt).toLocaleDateString()}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

{#if data.rows.length === 0}
	<p class="mt-6 text-slate-500">Nothing with that status.</p>
{/if}
