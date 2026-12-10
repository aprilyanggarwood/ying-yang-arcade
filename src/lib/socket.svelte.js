// one WebSocket for the whole app; pages read `live` and call connect/disconnect/send
import { PUBLIC_SOCKET_URL } from '$app/env/public';

const SOCKET_URL = PUBLIC_SOCKET_URL ?? 'ws://localhost:3000/ws';
const FINAL_CODES = [4001, 4003, 4004];   // retrying won't fix these
const MAX_DELAY = 10_000;

export const live = $state({
  status: 'idle',          // idle | connecting | open | reconnecting | closed
  game: null,
  online: [],
  turnSecondsLeft: null,
  receivedAt: null,
  error: null,             // last error code from the server, or why we stopped
});

let socket = null;
let gameId = null;
let retries = 0;
let retryTimer = null;

// start a connection to one game's room
export function connect(id) {
  disconnect();
  gameId = id;
  retries = 0;
  open();
}

function open() {
  live.status = retries === 0 ? 'connecting' : 'reconnecting';
  const ws = new WebSocket(SOCKET_URL);
  socket = ws;

  ws.onopen = async () => {
    const res = await fetch('/ticket');
    if (ws !== socket) return;                  // stale: we disconnected meanwhile
    if (!res.ok) {                              // logged out: don't retry
      ws.onclose = null;
      ws.close();
      live.status = 'closed';
      live.error = 'NOT_LOGGED_IN';
      return;
    }
    const { ticket } = await res.json();
    ws.send(JSON.stringify({ type: 'auth', ticket, gameId }));
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.type === 'game') {
      live.game = msg.game;
      live.receivedAt = Date.now();  
      live.online = msg.online;
      live.turnSecondsLeft = msg.turnSecondsLeft;
      live.status = 'open';
      live.error = null;
      retries = 0;                              // a good connection resets the backoff
    } else if (msg.type === 'error') {
      live.error = msg.code;
    }
  };

  ws.onclose = handleClose;
}

function handleClose(event) {
  socket = null;
  if ( FINAL_CODES.includes(event.code) ) {
    live.status = 'closed';
    live.error = event.reason;
    return;
  }
  const delay = Math.min(1000 * 2 ** retries, MAX_DELAY);
  retries++;
  live.status = 'reconnecting';
  retryTimer = setTimeout(open, delay);
}

// leave the room for good: no reconnecting
export function disconnect() {
  clearTimeout(retryTimer);
  retryTimer = null;
  if (socket) {
    socket.onclose = null;
    socket.close();
    socket = null;
  }
  live.status = 'idle';
  live.game = null;
  live.online = [];
  live.turnSecondsLeft = null;
  live.receivedAt = null;
  live.error = null;
}

// send a message to the server, e.g. send({ type: 'bid', quantity: 3, face: 4 })
export function send(msg) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  } else {
    live.error = 'NOT_CONNECTED';
  }
}