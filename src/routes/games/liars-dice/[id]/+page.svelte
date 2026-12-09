<script>
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { live, connect, disconnect, send } from '$lib/socket.svelte.js';

  onMount(() => {
    connect(page.params.id);
    return disconnect;          // runs when you leave the page
  });
</script>

<h1>Liar's Dice (test page)</h1>
<p>Status: {live.status} · Error: {live.error ?? 'none'}</p>
<button onclick={() => send({ type: 'start' })}>Start</button>
<pre>{JSON.stringify(live, null, 2)}</pre>