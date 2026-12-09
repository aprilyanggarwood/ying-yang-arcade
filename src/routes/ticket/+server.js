// GET /ticket: the browser asks its own server for a 30-second socket ticket
import { json, error } from '@sveltejs/kit';
import { apiFetch } from '$lib/server/api.js';

export async function GET({ cookies, setHeaders }) {
  const res = await apiFetch('/api/ticket', cookies);
  if (!res.ok) error(res.status, 'could not get a ticket');

  setHeaders({ 'cache-control': 'no-store' });   // every ticket must be fresh
  return json(await res.json());
}