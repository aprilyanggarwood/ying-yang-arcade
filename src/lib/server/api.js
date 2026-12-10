import { API_URL as API_URL_ENV } from '$app/env/private';

// Base URL of the Hono API (server-only); required, so SvelteKit stops at startup if it's missing
export const API_URL = API_URL_ENV;

// call the API, forwarding the caller's session cookie.
// retries once if the API is cold-starting (fetch fails / connection refused).
export async function apiFetch(path, cookies, options = {}) {
  const sessionId = cookies.get('sessionId');
  const doFetch = () => fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.headers ?? {}),
      ...(sessionId ? { cookie: `sessionId=${sessionId}` } : {}),
    },
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await doFetch();
    } catch {
      if (attempt === 2) throw new Error('API unavailable');
      await new Promise((r) => setTimeout(r, 5000));  // wait for cold start
    }
  }
}


// copy the API's sessionId cookie onto the browser; returns false if there wasn't one
export function forwardSessionCookie(res, cookies) {
  const match = res.headers.get('set-cookie')?.match(/sessionId=([^;]+)/);
  if (!match) return false;
  cookies.set('sessionId', match[1], {
    path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 7,
  });
  return true;
}