import { DurableObject } from 'cloudflare:workers';
import { htmlCacheKey, servePublicHtml } from '../html-swr.mjs';
import { updateVersionedState } from '../versioned-state.mjs';

const policy = { buildId: 'fixture-v1', ttlSeconds: 1, staleSeconds: 20 };
const migrations = [old => ({ ...old, label: 'counter' })];

export class CounterState extends DurableObject {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }
    return Response.json(await this.update(request.method === 'POST' ? 1 : 0));
  }

  seedLegacy() {
    return this.ctx.storage.put('state', { version: 0, value: { count: 5 } });
  }

  update(increment) {
    return updateVersionedState(
      this.ctx.storage,
      'state',
      () => ({ count: 0 }),
      migrations,
      value => {
        if (increment < 0) throw new Error('negative increment');
        const updated = { ...value, count: value.count + increment };
        return { value: updated, result: updated };
      },
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/__state/')) {
      const counter = env.STATE.getByName('example');
      if (url.pathname === '/__state/seed') {
        await counter.seedLegacy();
        return new Response(null, { status: 204 });
      }
      try {
        const increment = Number(url.searchParams.get('increment') ?? 0);
        return Response.json(await counter.update(increment));
      } catch (error) {
        return new Response(String(error), { status: 400 });
      }
    }
    if (url.pathname === '/') {
      return servePublicHtml(request, ctx, req => env.APP.fetch(req), policy);
    }
    const response = await env.APP.fetch(request);
    if (request.method === 'POST' && url.pathname === '/api/increment' && response.ok) {
      const key = htmlCacheKey(new URL('/', url), policy.buildId);
      await caches.default.delete(key).catch(console.error);
    }
    return response;
  },
};
