<script lang="ts">
	import { CATEGORY_LABEL } from '#lib/desk.ts';

	let { data } = $props();
</script>

<svelte:head><title>Knowledge base</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Knowledge base</h1>
<p class="mt-2 text-slate-600">
	The articles the assistant drafts from. A draft reads every article of the category triage
	chose for its ticket.
</p>

{#each data.groups as group (group.category)}
	<section class="mt-8">
		<h2 class="text-sm font-medium text-slate-500">{CATEGORY_LABEL[group.category]}</h2>
		<div class="mt-3 space-y-3">
			{#each group.articles as article (article.id)}
				<article class="rounded-lg bg-white p-5 ring-1 ring-slate-200">
					<h3 class="font-medium">{article.title}</h3>
					<p class="mt-2 leading-relaxed text-slate-700">{article.body}</p>
				</article>
			{/each}
		</div>
	</section>
{/each}
