import { fail, redirect } from '@sveltejs/kit';
import { API_URL, forwardSessionCookie } from '$lib/server/api.js';

export const actions = {
  default: async ({ request, cookies }) => {
    const data = await request.formData();
    const username = data.get('username');
    const password = data.get('password');

    // call the API's register endpoint
    const res = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    // if the API rejected it (e.g. 409 username taken), show the error
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return fail(res.status, { error: body.message ?? 'Registration failed' });
    }

    // the API started a session: copy its cookie onto the browser
    forwardSessionCookie(res, cookies);

    // success -> go home (now logged in)
    throw redirect(303, '/');
  },
};