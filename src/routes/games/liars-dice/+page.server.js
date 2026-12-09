import { redirect, fail } from '@sveltejs/kit';
import { apiFetch } from '$lib/server/api.js';

// open Liar's Dice games plus the ones you're in
export async function load({ locals, cookies }) {
  if (!locals.user) redirect(303, '/login');

  const res = await apiFetch('/api/liars-dice', cookies);
  const games = res.ok ? await res.json() : [];
  return { games };
}

export const actions = {
  // create a game -> go to its table
  create: async ({ cookies }) => {
    const res = await apiFetch('/api/liars-dice', cookies, { method: 'POST' });
    if (!res.ok) return fail(res.status, { error: 'Could not create game' });
    const game = await res.json();
    redirect(303, `/games/liars-dice/${game._id}`);
  },

  // take a seat -> go to its table
  join: async ({ cookies, request }) => {
    const data = await request.formData();
    const id = data.get('id');
    const res = await apiFetch(`/api/liars-dice/${id}/join`, cookies, { method: 'POST' });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return fail(res.status, { error: body.message ?? 'Could not join game' });
    }
    redirect(303, `/games/liars-dice/${id}`);
  },
};