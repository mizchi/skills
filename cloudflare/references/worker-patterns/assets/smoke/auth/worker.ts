import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './auth-schema';

type Env = {
  DB: Parameters<typeof drizzle>[0];
  APP: { fetch(request: Request): Promise<Response> };
  AUTH_ORIGIN: string;
  BETTER_AUTH_SECRET: string;
};

function privateResponse(response: Response) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(response.body, { status: response.status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const auth = betterAuth({
      baseURL: env.AUTH_ORIGIN,
      secret: env.BETTER_AUTH_SECRET,
      database: drizzleAdapter(drizzle(env.DB), { provider: 'sqlite', schema }),
      emailAndPassword: { enabled: true },
    });

    if (pathname.startsWith('/api/auth/')) {
      return privateResponse(await auth.handler(request));
    }
    if (pathname !== '/api/private/counter') {
      return new Response('Not found', { status: 404 });
    }
    if (request.method !== 'GET' && request.method !== 'POST') {
      return privateResponse(new Response('Method not allowed', { status: 405 }));
    }
    if (request.method === 'POST' && request.headers.get('Origin') !== env.AUTH_ORIGIN) {
      return privateResponse(new Response('Forbidden', { status: 403 }));
    }

    const session = await auth.api.getSession({
      headers: request.headers,
      query: { disableCookieCache: true, disableRefresh: true },
    });
    if (!session) {
      return privateResponse(new Response('Unauthorized', { status: 401 }));
    }

    // APP is reachable through this service binding. Replace any caller-supplied identity.
    const headers = new Headers(request.headers);
    headers.delete('Cookie');
    headers.delete('Authorization');
    headers.set('X-Verified-User-Id', session.user.id);
    return privateResponse(await env.APP.fetch(new Request(request, { headers })));
  },
};
