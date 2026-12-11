<script>
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { live, connect, disconnect, send } from '$lib/socket.svelte.js';
  import { isHigherBid, countMatching } from '@april-cs-npm/arcade-core';

  let { data, form } = $props();
  let user = $derived(page.data.user);

  // a clock that ticks every second, for the skip countdown
  let now = $state(Date.now());

    // the same rule the server uses, so the button only enables for a legal raise
  let legalBid = $derived(isHigherBid({ quantity, face }, game.currentBid));

  // every die still in play, for judging how bold a bid is
  let totalDice = $derived(game.players.reduce((sum, p) => sum + p.diceCount, 0));

  onMount(() => {
    if (seatedHere) connect(page.params.id);
    const tick = setInterval(() => (now = Date.now()), 1000);
    return () => {
      clearInterval(tick);
      disconnect();
    };
  });

  // the live game once connected; the server-loaded copy until then
  let game = $derived(live.game ?? data.game);
  let seatedHere = $derived(game.players.some((p) => String(p.userId) === String(user?._id)));

  let myTurn = $derived(game.turn === user?.username);
  let isCreator = $derived(String(game.creator) === String(user?._id));

  // the skip countdown: arrival time + seconds left, minus the current time
  let deadline = $derived(
    live.turnSecondsLeft === null ? null : live.receivedAt + live.turnSecondsLeft * 1000
  );
  let secondsLeft = $derived(
    deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000))
  );

  const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  // the bid form
  let quantity = $state(1);
  let face = $state(2);

  function bid(event) {
    event.preventDefault();
    send({ type: 'bid', quantity, face });
  }

  function challenge() {
    send({ type: 'challenge' });
  }

  const MESSAGES = {
    NOT_YOUR_TURN: "It isn't your turn.",
    INVALID_BID: 'Your bid must beat the current one, with a face from 2 to 6.',
    NO_BID: 'There is no bid to challenge yet.',
    NOT_CREATOR: 'Only the player who created the game can start it.',
    NOT_ENOUGH_PLAYERS: 'You need at least 3 players to start.',
    PLAYERS_OFFLINE: 'Everyone seated must be online to start.',
    ALREADY_STARTED: 'This game has already started.',
    NOT_CONNECTED: 'Not connected yet. Try again in a moment.',
    NOT_LOGGED_IN: 'Please log in again.',
  };
  let errorText = $derived(live.error ? (MESSAGES[live.error] ?? live.error) : null);

  let statusText = $derived(
    game.status === 'waiting' ? `Waiting for players · ${game.players.length} seated`
    : game.status === 'complete'
      ? (game.winner === user?.username ? 'You win! 🎉' : `${game.winner} wins.`)
    : myTurn ? 'Your turn: raise the bid or challenge it.'
    : `${game.turn}'s turn.`
  );
</script>

<main>
  <h1>Liar's Dice <span class="game-code">Game {game._id.slice(-4).toUpperCase()}</span></h1>

  {#if live.status === 'reconnecting'}
    <p class="banner" role="status">Connection lost. Reconnecting…</p>
  {/if}

  <p class="status" class:mine={myTurn} aria-live="polite">{statusText}</p>
  {#if errorText}<p class="error" role="alert">{errorText}</p>{/if}

  <section aria-labelledby="players-h">
    <h2 id="players-h">Players</h2>
    <ul class="players">
      {#each game.players as p (p.userId)}
        <li class:turn={p.username === game.turn} class:offline={!live.online.includes(p.username)}>
          <strong>{p.username}{p.username === user?.username ? ' (you)' : ''}</strong>
          <span>{live.online.includes(p.username) ? 'online' : 'offline'}</span>
          {#if game.status !== 'waiting'}
            <span>{p.diceCount === 0 ? 'out' : `${p.diceCount} ${p.diceCount === 1 ? 'die' : 'dice'}`}</span>
          {/if}
          {#if p.username === game.turn}
            <span>to play{secondsLeft !== null ? ` · skipped in ${secondsLeft}s` : ''}</span>
          {/if}
        </li>
      {/each}
    </ul>
  </section>

  {#if game.status === 'waiting'}
    {#if !seatedHere}
      {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
      <form method="POST" action="?/join">
        <button class="btn" type="submit">Join this game</button>
      </form>
    {:else}
      <p class="invite">Invite players with this link: <code>{page.url.href}</code></p>
      {#if isCreator}
        <button class="btn" onclick={() => send({ type: 'start' })}>Start game</button>
      {:else}
        <p>Waiting for the creator to start the game.</p>
      {/if}
    {/if}
  {/if}

  {#if game.status === 'active'}
    <section aria-labelledby="hand-h">
      <h2 id="hand-h">Your dice</h2>
      <p class="dice" role="img" aria-label={`Your dice: ${game.myDice.join(', ')}`}>
        {#each game.myDice as d, i (i)}<span aria-hidden="true">{FACES[d]}</span>{/each}
      </p>
    </section>

    <section aria-labelledby="bid-h">
      <h2 id="bid-h">Current bid</h2>
      {#if game.currentBid}
        <p class="current-bid">{game.currentBid.username} says at least {game.currentBid.quantity} × {game.currentBid.face}s.</p>
      {:else}
        <p>No bid yet this round.</p>
      {/if}

      <form class="bid" onsubmit={bid}>
        <label>Quantity <input class="field" type="number" min="1" bind:value={quantity} disabled={!myTurn} /></label>
        <label>Face
          <select class="field" bind:value={face} disabled={!myTurn}>
            {#each [2, 3, 4, 5, 6] as f (f)}<option value={f}>{f}</option>{/each}
          </select>
        </label>
        <button class="btn" type="submit" disabled={!myTurn || !legalBid}>Bid</button>
        <button class="btn secondary" type="button" onclick={challenge} disabled={!myTurn || !game.currentBid}>Challenge</button>
      </form>
      <p>{totalDice} dice on the table.</p>
      {#if myTurn && !legalBid}<p class="hint">Raise the quantity, or keep it and pick a higher face.</p>{/if}
    </section>
  {/if}

  {#if game.lastResult}
    {@const r = game.lastResult}
    <section aria-labelledby="reveal-h">
      <h2 id="reveal-h">Round {r.round} reveal</h2>
      <p>
        {r.challenger} challenged {r.bid.username}'s bid of {r.bid.quantity} × {r.bid.face}s.
        There were {r.actual}, counting ones. <strong>{r.loser}</strong> lost a die.
      </p>
      
      <ul class="hands">
        {#each r.hands as h (h.username)}
          {@const matched = countMatching([h.dice], r.bid.face)}
          <li>
            <strong class="hand-name">{h.username}</strong>
            <span
              class="hand-dice"
              role="img"
              aria-label={`${h.dice.join(', ')}. ${matched} counted.`}
            >
              {#each h.dice as d, i (i)}
                <span class="die" class:counts={d === r.bid.face || d === 1} aria-hidden="true">{FACES[d]}</span>
              {/each}
            </span>
            <span class="hand-count">{matched} counted</span>
          </li>
        {/each}
      </ul>

    </section>
  {/if}
  <p><a href="/games/liars-dice">← Back to lobby</a></p>
</main>

<style>
  h1 { font-size: clamp(2rem, 6vw, 2.75rem); margin: 0 0 var(--sp-1); }
  h2 { font-size: 1.35rem; margin: 0 0 var(--sp-1); }
  section { margin-top: var(--sp-3); }

  /* status line: "your turn" changes text, color, and weight */
  .status {
    font-size: 1.25rem;
    padding: var(--sp-1) var(--sp-2);
    background: var(--cream);
    border-left: 6px solid var(--olive);
    border-radius: var(--radius);
  }
  .status.mine {
    background: var(--plaque);
    color: var(--gold);
    border-left-color: var(--gold);
    font-weight: 700;
  }
  .banner {
    background: #fff3cd;
    border: 2px dashed var(--ink);
    padding: var(--sp-1) var(--sp-2);
    border-radius: var(--radius);
  }
  .error { color: #b00020; font-weight: 700; }
  .hint { color: var(--ink-soft); }

  /* seats: two per row on a phone, more on wider screens */
  .players {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: var(--sp-1);
  }
  .players li {
    display: flex;
    flex-direction: column;
    padding: var(--sp-1) var(--sp-2);
    background: var(--cream);
    border: 2px solid var(--olive);
    border-radius: var(--radius);
  }
  .players li.turn { border: 4px solid var(--gold); box-shadow: 0 0 0 2px var(--plaque); }
  .players li.offline { border-style: dashed; color: var(--ink-soft); }

  /* the long invite URL must wrap at 320px instead of widening the page */
  .invite code { overflow-wrap: anywhere; }

  /* your hand: a dark dice tray */
  .dice {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin: 0;
    padding: var(--sp-1) var(--sp-2);
    font-size: clamp(2.5rem, 11vw, 3.5rem);
    line-height: 1;
    background: var(--plaque);
    color: var(--cream);
    border-radius: var(--radius);
  }

  .current-bid { font-size: 1.2rem; }
  .bid { display: flex; flex-wrap: wrap; align-items: end; gap: var(--sp-2); margin-top: var(--sp-1); }
  .bid label { display: flex; flex-direction: column; gap: 0.25rem; font-weight: 700; }
  .bid input { width: 6ch; }

  /* the reveal */
  .hands { list-style: none; padding: 0; display: grid; gap: var(--sp-2); }
  .hands li {
    display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-1) var(--sp-2);
    padding: var(--sp-1) var(--sp-2);
    border: 2px solid var(--olive);
    border-radius: var(--radius);
  }
  .hand-name { font-size: 1.5rem; min-width: 6ch; }
  .hand-dice { display: flex; flex-wrap: wrap; gap: 0.35rem; }
  .die {
    font-size: clamp(2.25rem, 9vw, 3.25rem);
    line-height: 1;
    padding: 0.1rem 0.2rem;
    border: 3px solid transparent;
    border-radius: 8px;
  }
  .die.counts { background: var(--gold); border-color: var(--ink); }
  .hand-count { font-size: 1.25rem; font-weight: 700; }
  .game-code { display: block; font-size: 1.1rem; color: var(--ink-soft); }
</style>