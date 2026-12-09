import { redirect, error } from '@sveltejs/kit';
import { apiFetch } from '$lib/server/api.js';

// the game as this player may see it, before the socket connects
export async function load({ locals, cookies, params }) {
  if (!locals.user) redirect(303, '/login');

  const res = await apiFetch(`/api/liars-dice/${params.id}`, cookies);
  if (res.status === 404) error(404, 'Game not found');
  if (res.status === 403) error(403, "You're not seated in this game");
  if (!res.ok) error(res.status, 'Could not load the game');

  return { game: await res.json() };
}