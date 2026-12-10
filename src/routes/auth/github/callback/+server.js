// GET /auth/github/callback: GitHub sends the browser back here with ?code=...&state=...
import { redirect, error } from '@sveltejs/kit';
import { API_URL, forwardSessionCookie } from '$lib/server/api.js';

export async function GET({ url, cookies }) {
  // the player clicked Cancel on GitHub
  if (url.searchParams.get('error')) redirect(303, '/login');

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const saved = cookies.get('oauth_state');
  cookies.delete('oauth_state', { path: '/auth/github' });   // single use, pass or fail

  // the state check: this login must be the one we started
  if (!code || !state || !saved || state !== saved) {
    error(400, 'This login could not be verified. Please try again.');
  }

  // the API trades the code with GitHub; the browser never sees the secret or the token
  const res = await fetch(`${API_URL}/api/auth/github`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) error(401, 'GitHub login failed. Please try again.');

  if (!forwardSessionCookie(res, cookies)) {
    error(500, 'Could not start your session.');
  }
  redirect(303, '/');
}