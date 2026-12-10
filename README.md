# April's Game Parlor (Arcade)

A SvelteKit arcade. It ports my CS5610 Project 1 site (home, crossword, about,
contact) into a Svelte app and adds three games: a single-player **2048**, a
two-player **Battleship**, and a real-time **Liar's Dice** for 3 to 6 players
played over WebSockets. Players can sign up with a password or log in with
**GitHub**.

**Live site:** https://ying-yang-arcade.onrender.com
**Game API:** https://ying-yang-arcade-api.onrender.com
**Game logic package:** [@april-cs-npm/arcade-core](https://www.npmjs.com/package/@april-cs-npm/arcade-core)

**Author:** April Yang

## Pages

- **Home** (`/`) — landing page with the game cabinets.
- **Crossword** (`/crossword`) — a CSS-only 6x6 Seattle-themed mini crossword
  ported from Project 1.
- **2048** (`/2048`) — the sliding-tile game, playable with arrow keys (and
  on-screen arrows on mobile).
- **Battleship** (`/games/battleship`) — a two-player game. The lobby lists open
  games to join and your own games; the board at `/games/battleship/[id]` is
  where you play.
- **Liar's Dice** (`/games/liars-dice`) — a real-time bluffing game. The lobby
  creates and joins games; the table at `/games/liars-dice/[id]` is where you
  play. That address is also the invite link a game's creator shares.
- **About** (`/about`) and **Contact** (`/contact`).
- **Login / Register** (`/login`, `/register`) — password accounts, plus
  **Log in with GitHub**.
- **Games** (`/games`) — a small page linking to Battleship and Liar's Dice. It
  isn't in the nav, since the nav links to each game directly; it exists so that
  `/games` shows something useful instead of a 404 if someone shortens a game's
  URL.

## How the games are built

The game rules live in a separate npm package, `@april-cs-npm/arcade-core`
(currently 1.3.0), which is pure JavaScript with no Svelte, no DOM, and no Node
APIs:

- **2048:** `move`, `spawn`, `hasMoves`, `canMove`, `score`
- **Battleship:** `createRandomBoard`, `isValidShot`, `updateBoard`, `isGameComplete`
- **Liar's Dice:** `rollDice`, `countMatching`, `isHigherBid`, `resolveChallenge`

This app and the API install the same published package. The API uses it to
enforce the rules; this app uses `isHigherBid` so the Bid button only enables for
a legal raise. The browser check is a convenience only: the server checks every
move again.

### Architecture

There are two servers:

- **This SvelteKit app** serves the pages. For game and user data, it calls the
  API over HTTP, forwarding the player's session cookie. The browser never calls
  the API's HTTP routes directly.
- **The Hono API** owns all game state and also accepts **WebSocket** connections
  for Liar's Dice. The browser connects to the API's socket directly.

**Socket tickets.** On Render, the two servers run on different hosts, so the
login cookie can't reach the API's socket. Instead, before each connection
attempt the browser asks this app for a ticket at `/ticket`. SvelteKit fetches a
signed, 30-second ticket from the API using the session cookie, and the browser
sends it as the socket's first message.

**One socket for the app.** `src/lib/socket.svelte.js` owns the connection,
outside any component. Pages read its shared `live` state (connection status,
game, who is online, turn countdown, last error) and call `connect`,
`disconnect`, and `send`. If the connection drops, it reconnects with a fresh
ticket, waiting 1s, 2s, 4s, and so on up to 10s between tries, and the page shows
"Connection lost. Reconnecting…". It stops for good on close codes that a retry
can't fix: 4001 (not logged in), 4003 (not in this game), and 4004 (no such
game). The full socket message protocol is documented in the API's README.

**Hidden information.** The API sends each player their own view of the game:
everyone's dice **counts**, but dice **faces** only for the player's own hand.
After a challenge, that round's hands are revealed to everyone, and the new
round's dice stay private.

## Liar's Dice house rules

- 3 to 6 players, each starting with 5 dice.
- Each round, every player still in rolls their dice in secret.
- **Ones are wild:** a 1 counts as every face.
- **No bidding on ones:** a bid's face must be 2 through 6.
- **Raising a bid:** a new bid must have a larger quantity (any face), or the
  same quantity with a higher face.
- **Challenging:** on your turn you may challenge the current bid instead. If
  the table has at least that many matching dice, the bid holds and the
  challenger loses a die; otherwise the bidder loses a die.
- **Who opens a round:** the loser of the last challenge, or the next player
  with dice if the loser is out.
- A player with no dice is out. The last player with dice wins.
- **Starting:** only the creator can start, once at least 3 players are seated
  and everyone seated is online. After that, the invite link returns 409.
- **Disconnected players:** if it is a disconnected player's turn, the server
  waits 20 seconds (shown as a countdown), then passes the turn to the next
  player, who faces the same standing bid. A skipped player keeps their dice and
  can play normally after reconnecting.

## Login with GitHub (OAuth)

Players can log in with a GitHub account as well as with a username and
password. Password signup and login work exactly as before.

1. **Log in with GitHub** goes to `/auth/github`. SvelteKit creates a random
   `state` value, stores it in an httpOnly cookie (10 minutes, scoped to
   `/auth/github`), and redirects to GitHub.
2. After the player approves, GitHub redirects to `/auth/github/callback` with a
   one-time `code` and the same `state`.
3. The callback checks that `state` matches the cookie, then deletes the cookie,
   so each login can be completed only once. A mismatch shows a 400 error. This
   stops another site from starting a login on a player's behalf.
4. SvelteKit sends the `code` to the API (`POST /api/auth/github`). The API
   exchanges it with GitHub for an access token using the client secret, then
   reads the player's GitHub profile. The secret and the token never reach the
   browser.
5. The API finds or creates the user and starts a normal session. From then on,
   a GitHub user gets socket tickets and plays exactly like a password user.

The access token is used once, to read the profile, and is never stored. The app
requests no extra GitHub permissions.

**Accounts with the same name or email.** Password accounts store only a
username, not an email, so a GitHub login is never merged into a password
account. GitHub accounts are matched by GitHub's numeric user ID, which stays the
same even if the player renames their GitHub account. If someone has both kinds
of account, they are two separate accounts. Linking by email was avoided on
purpose: it would let anyone who controls an email address take over the
matching account.

If a GitHub username is already taken by a password account, the GitHub account
gets a free variant: `april-gh1`, then `april-gh2`, and so on. A GitHub-only
account has no password, so the password form rejects it with the usual "invalid
username or password" message.

**Development and production** use two separate GitHub OAuth apps, each with its
own client ID and secret:

| App | Redirect URI |
| --- | --- |
| Ying-Yang Arcade (dev) | `http://localhost:5173/auth/github/callback` |
| Ying-Yang Arcade | `https://ying-yang-arcade.onrender.com/auth/github/callback` |

### Features
- **2048:** persistent high score (localStorage), saved game on reload, seeded
  games, keyboard play, on-screen arrows on mobile, `aria-live` announcements.
- **Battleship:** a game lobby, two 10x10 boards, keyboard-playable firing with a
  visible focus ring, hit/miss shown with both color and symbols (not color
  alone), and a Svelte transition when a shot lands. The board is responsive
  down to 320px.
- **Liar's Dice:** real-time updates for every player, presence (online and
  offline), a live skip countdown, a reveal of every hand after each challenge,
  and automatic reconnection. Fully keyboard playable with real form controls;
  dice have text alternatives for screen readers; turn changes are announced
  with `aria-live`; the current player is marked with an outline, not color
  alone.

## Built with

- SvelteKit 3 (Svelte 5, runes), `@sveltejs/adapter-node`
- [@april-cs-npm/arcade-core](https://www.npmjs.com/package/@april-cs-npm/arcade-core) for 2048, Battleship, and Liar's Dice logic
- The browser's built-in `WebSocket` (no socket library)
- GitHub OAuth, implemented directly with `fetch` (no auth library or hosted
  auth product)
- Font Awesome icons (Contact page) and Google Fonts (Libre Baskerville, Edu SA Beginner)

## Run locally

This app needs the API running too. Start the API first (see its repo), then:

```bash
git clone https://github.com/aprilyanggarwood/ying-yang-arcade.git
cd ying-yang-arcade
npm install
cp .env.example .env    # then fill in the values
npm run dev
```

Open http://localhost:5173.

### Environment variables

Every variable is declared in `src/env.js` (SvelteKit 3's `defineEnvVars`) and
imported from `$app/env/private` or `$app/env/public`.

| Variable | Used for | Local value |
| --- | --- | --- |
| `PUBLIC_SOCKET_URL` | The API's socket address, sent to the browser | `ws://localhost:3000/ws` |
| `GITHUB_CLIENT_ID` | Starting a GitHub login (the dev OAuth app's client ID) | from your GitHub OAuth app |
| `API_URL` | Where SvelteKit's server calls the API | defaults to `http://localhost:3000` |

The client secret is **not** used here: only the API holds it.

## Build

```bash
npm run build
node build/index.js
```

## Deployment

Deployed on Render with `adapter-node`. Build: `npm install && npm run build`.
Start: `node build/index.js`. Environment variables on Render:

- `API_URL` — the live API's URL
- `ORIGIN` — this site's own live URL (needed by SvelteKit for form actions)
- `PUBLIC_SOCKET_URL` — the live API's socket, with `wss://`:
  `wss://ying-yang-arcade-api.onrender.com/ws`
- `GITHUB_CLIENT_ID` — the **production** GitHub OAuth app's client ID

The free tier sleeps when idle, so the first request after inactivity may take
up to a minute. Server-side calls to the API retry while it wakes up, and the
socket reconnects with backoff. Nothing pings the services on a timer to keep
them awake.

## Project structure

```
src/
├── app.css                   # shared design tokens + reset
├── app.html
├── env.js                    # declares every environment variable
├── hooks.server.js           # resolves the logged-in user from the session cookie
├── lib/
│   ├── game.svelte.js         # 2048 shared state (high score, localStorage)
│   ├── socket.svelte.js       # the one WebSocket: live state, reconnect, send
│   ├── server/
│   │   └── api.js             # API base URL, cookie-forwarding fetch, session cookie helper
│   └── components/
│       ├── Nav.svelte
│       ├── Footer.svelte
│       ├── Crossword.svelte
│       ├── Board.svelte
│       ├── Tile.svelte
│       ├── Score.svelte
│       ├── NewGameButton.svelte
│       └── TouchControls.svelte
└── routes/
    ├── +layout.svelte
    ├── +layout.server.js      # passes the user to every page
    ├── +page.svelte           # home
    ├── 2048/+page.svelte
    ├── crossword/+page.svelte
    ├── about/+page.svelte
    ├── contact/+page.svelte
    ├── login/
    ├── register/
    ├── logout/
    ├── auth/github/           # start a GitHub login + /callback
    ├── ticket/+server.js      # 30-second socket ticket, fetched from the API
    └── games/
        ├── +page.svelte       # hub page
        ├── battleship/        # lobby + [id] board
        └── liars-dice/        # lobby + [id] table
```