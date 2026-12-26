<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';

	let { children } = $props();

	const nav = [
		{ href: '/', label: 'Inbox' },
		{ href: '/kb', label: 'Knowledge base' },
		{ href: '/new', label: 'Open a ticket' }
	];
</script>

<div class="min-h-full bg-slate-50 text-slate-900">
	<header class="border-b border-slate-200 bg-white">
		<div class="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-6 py-5">
			<a href="/" class="text-lg font-semibold tracking-tight">Quillwren Support</a>
			<nav class="flex gap-5 text-sm">
				{#each nav as item (item.href)}
					<a
						href={item.href}
						class="hover:text-slate-900 {page.url.pathname === item.href
							? 'font-medium text-slate-900'
							: 'text-slate-500'}"
					>
						{item.label}
					</a>
				{/each}
			</nav>
		</div>
	</header>

	<main class="mx-auto max-w-4xl px-6 py-10">
		{@render children()}
	</main>

	<footer class="mx-auto max-w-4xl px-6 py-10 text-sm text-slate-500">
		Served by SvelteKit, stored in LyEve. Triage and drafts come from flows on the engine.
	</footer>
</div>
