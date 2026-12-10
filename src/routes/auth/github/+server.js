// GET /auth/github: start a GitHub login
import { redirect, error } from '@sveltejs/kit';
import { GITHUB_CLIENT_ID } from '$app/env/private';

export function GET({ url, cookies }) {
  // fail loudly if the app isn't configured, instead of sending players to a broken GitHub page
  if (!GITHUB_CLIENT_ID) error(500, 'GITHUB_CLIENT_ID is missing from .env');

  // a random value GitHub will hand back, so we know this login started here
  const state = crypto.randomUUID();
  cookies.set('oauth_state', state, {
    path: '/auth/github', httpOnly: true, sameSite: 'lax', maxAge: 60 * 10,
  });

  const params = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID,
    redirect_uri: `${url.origin}/auth/github/callback`,
    state,
  });
  redirect(302, `https://github.com/login/oauth/authorize?${params}`, { external: true });
}