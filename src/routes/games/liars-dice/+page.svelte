<script>
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { refreshAll } from '$app/navigation';

  let { data, form } = $props();
  let user = $derived(page.data.user);

  // am I seated in this game?
  function seated(game) {
    return game.players.some((p) => String(p.userId) === String(user?._id));
  }

  let myGames = $derived(data.games.filter((g) => seated(g)));
  let openGames = $derived(data.games.filter((g) => !seated(g) && g.status === 'waiting'));

  function names(game) {
    return game.players.map((p) => p.username).join(', ');
  }

    // a short, speakable label for a game: the last 4 characters of its id
  function shortCode(game) {
    return game._id.slice(-4).toUpperCase();
  }

  function gameLabel(game) {
    if (game.status === 'waiting') return `waiting · ${game.players.length} of 6 seats`;
    if (game.status === 'complete') {
      return game.winner === user?.username ? 'you won' : `${game.winner} won`;
    }
    return game.turn === user?.username ? 'your turn' : `${game.turn}'s turn`;
  }

  // the lobby isn't on the socket, so reload its list every 10 seconds,
  // and right away whenever the player comes back to this window
  onMount(() => {
    const refresh = () => refreshAll();
    const timer = setInterval(refresh, 10_000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  });
</script>

<main>
  <h1>Liar's Dice</h1>
  <p>3 to 6 players. Ones are wild. Bluff, raise, or call it.</p>

  {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}

  <form method="POST" action="?/create">
    <button class="btn" type="submit">New game</button>
  </form>

  <section>
    <h2>Open games to join</h2>
    {#if openGames.length === 0}
      <p>No open games right now. Create one above.</p>
    {:else}
      <ul>
        {#each openGames as game (game._id)}
          <li>
            <span><strong>Game {shortCode(game)}</strong> · {names(game)} · {gameLabel(game)}</span>
            <form method="POST" action="?/join">
              <input type="hidden" name="id" value={game._id} />
              <button class="btn" type="submit">Join</button>
            </form>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section>
    <h2>Your games</h2>
    {#if myGames.length === 0}
      <p>You're not in any games yet.</p>
    {:else}
      <ul>
        {#each myGames as game (game._id)}
          <li>
            <a href="/games/liars-dice/{game._id}"><strong>Game {shortCode(game)}</strong> · {names(game)} · {gameLabel(game)}</a>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</main>

<style>
  .error { color: #b00020; }
  section { margin-top: var(--sp-3); }
  ul { list-style: none; padding: 0; }
  li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); margin-bottom: var(--sp-1); }

  li {
  padding: var(--sp-1) var(--sp-2);
  background: var(--cream);
  border: 2px solid var(--olive);
  border-radius: var(--radius);
  }
  li a { color: var(--olive-deep); font-weight: 700; }
</style>