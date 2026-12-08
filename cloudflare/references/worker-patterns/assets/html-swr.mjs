const bypassHeaders = [
  'authorization', 'cookie', 'cf-access-jwt-assertion', 'range',
  'if-match', 'if-none-match', 'if-modified-since', 'if-unmodified-since', 'if-range',
];
const freshUntil = 'x-example-fresh-until';
const staleUntil = 'x-example-stale-until';

export function htmlCacheKey(url, buildId) {
  const key = new URL(url);
  key.search = '';
  key.searchParams.set('__html_build', buildId);
  return new Request(key);
}

function isDocument(request) {
  const accept = request.headers.get('accept')?.toLowerCase() ?? '';
  return request.method === 'GET'
    && !new URL(request.url).search
    && !bypassHeaders.some(header => request.headers.has(header))
    && accept.split(',').some(type => {
      const [mediaType, ...parameters] = type.split(';').map(part => part.trim());
      return mediaType === 'text/html' && !parameters.some(part => /^q\s*=\s*0(?:\.0*)?$/.test(part));
    })
    && (request.headers.get('sec-fetch-mode') ?? 'navigate') === 'navigate';
}

function mayStore(response) {
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  return response.status === 200 && type === 'text/html'
    && !response.headers.has('set-cookie')
    && !response.headers.has('vary')
    && !/(?:^|,)\s*(?:private|no-cache|no-store)(?=\s*(?:=|,|$))/i.test(
      response.headers.get('cache-control') ?? '',
    );
}

function clientResponse(response, state) {
  const headers = new Headers(response.headers);
  headers.delete(freshUntil);
  headers.delete(staleUntil);
  headers.set('x-html-cache', state);
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(response.body, { status: response.status, headers });
}

// Install only on an explicitly selected public document route.
export async function servePublicHtml(request, ctx, render, {
  buildId, ttlSeconds, staleSeconds, cache = caches.default,
}) {
  if (!(ttlSeconds > 0 && staleSeconds > 0) || !isDocument(request)) return render(request);
  const key = htmlCacheKey(request.url, buildId);
  const cached = await cache.match(key).catch(() => undefined);
  const now = Date.now();
  if (cached && Number(cached.headers.get(freshUntil)) > now) return clientResponse(cached, 'HIT');

  const store = async (response) => {
    const headers = new Headers(response.headers);
    const deadline = Date.now() + ttlSeconds * 1000;
    headers.set(freshUntil, String(deadline));
    headers.set(staleUntil, String(deadline + staleSeconds * 1000));
    headers.set('cache-control', `public, max-age=${ttlSeconds + staleSeconds}`);
    await cache.put(key, new Response(response.body, { status: response.status, headers }));
  };

  if (cached && Number(cached.headers.get(staleUntil)) > now) {
    ctx.waitUntil((async () => {
      const next = await render(request);
      if (mayStore(next)) await store(next);
      else if (next.status < 500 && next.status !== 429) await cache.delete(key);
    })().catch(console.error));
    return clientResponse(cached, 'STALE');
  }

  const live = await render(request);
  if (!mayStore(live)) return live;
  ctx.waitUntil(store(live.clone()).catch(console.error));
  return clientResponse(live, 'MISS');
}
