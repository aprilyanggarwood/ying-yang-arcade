import { redirect, error, fail } from '@sveltejs/kit';
import { apiFetch } from '$lib/server/api.js';

// the game as this player may see it, before the socket connects
export async function load({ locals, cookies, params }) {
  if (!locals.user) redirect(303, '/login');

  const res = await apiFetch(`/api/liars-dice/${params.id}`, cookies);
  if (res.status === 404) error(404, 'Game not found');
  if (res.status === 409) error(409, 'This game has already started');
  if (!res.ok) error(res.status, 'Could not load the game');

  return { game: await res.json() };
}

export const actions = {
  // take a seat from the shared link, then reload the page as a seated player
  join: async ({ cookies, params, url }) => {
    const res = await apiFetch(`/api/liars-dice/${params.id}/join`, cookies, { method: 'POST' });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return fail(res.status, { error: body.message ?? 'Could not join game' });
    }
    redirect(303, url.pathname);
  },
};