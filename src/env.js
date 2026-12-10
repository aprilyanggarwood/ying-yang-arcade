// every environment variable the frontend uses, declared in one place
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  API_URL: {},                             // where SvelteKit's server calls the API
  GITHUB_CLIENT_ID: {},                    // private by default: server code only
  PUBLIC_SOCKET_URL: { public: true },     // safe for the browser: just an address
});
