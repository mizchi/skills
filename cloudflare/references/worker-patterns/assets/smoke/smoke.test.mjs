import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { get } from 'node:http';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Miniflare } from 'miniflare';

async function worker(config, mainModule, files) {
  const modules = await Promise.all(files.map(async ([name, path, type = 'esm']) => [
    name, { type, contents: new Uint8Array(await readFile(new URL(path, import.meta.url))) },
  ]));
  return { config: { compatibilityDate: '2026-11-27', ...config,
    manifest: { mainModule, modules: Object.fromEntries(modules) } } };
}

const native = {
  moonbit: ['moonbit-worker.mjs', [
    ['moonbit-worker.mjs', './moonbit-worker.mjs'],
    ['_build/js/release/build/cf_worker_patterns.js', './_build/js/release/build/cf_worker_patterns.js'],
  ]],
  rust: ['index.js', [
    ['index.js', './rust/build/index.js'],
    ['index_bg.wasm', './rust/build/index_bg.wasm', 'wasm'],
  ]],
};

async function start(language, t) {
  const mf = new Miniflare({
    host: '127.0.0.1',
    port: 0,
    workers: [
      await worker({
        name: 'front',
        env: {
          APP: { type: 'worker', worker: 'app' },
          STATE: { type: 'durable-object', worker: 'front', exportName: 'CounterState' },
        },
        exports: { CounterState: { type: 'durable-object', storage: 'sqlite' } },
      }, 'smoke/fixture.mjs', [
        ['smoke/fixture.mjs', './fixture.mjs'],
        ['html-swr.mjs', '../html-swr.mjs'],
        ['versioned-state.mjs', '../versioned-state.mjs'],
      ]),
      await worker({
        name: 'app',
        env: {
          DB: { type: 'd1', id: 'counter' },
          STATE: { type: 'durable-object', worker: 'front', exportName: 'CounterState' },
        },
      }, ...native[language]),
    ],
  });
  t.after(() => mf.dispose());
  const url = await mf.ready;
  const db = await mf.getD1Database('DB', 'app');
  const migration = await readFile(new URL('./0001_counter.sql', import.meta.url), 'utf8');
  await db.exec(migration.trim());
  return { url, app: await mf.getWorker('app') };
}

for (const language of Object.keys(native)) {
  test(`${language}: SSR and D1 through public HTML cache`, async t => {
    const { url, app } = await start(language, t);
    const document = async (headers = {}, query = '') => {
      // Node fetch supplies Sec-Fetch-Mode: cors. Send document headers explicitly.
      return new Promise((resolve, reject) => {
        get(new URL(query || '/', url), {
          headers: { accept: 'text/html', 'sec-fetch-mode': 'navigate', ...headers },
        }, async response => {
          try {
            let html = '';
            response.setEncoding('utf8');
            for await (const chunk of response) html += chunk;
            assert.equal(response.statusCode, 200, html);
            resolve([response.headers['x-html-cache'] ?? null, html]);
          } catch (error) {
            reject(error);
          }
        }).on('error', reject);
      });
    };
    assert.deepEqual(await document(), ['MISS', '<output>0</output>']);
    assert.deepEqual(await document(), ['HIT', '<output>0</output>']);

    const increment = '/api/increment';
    assert.deepEqual(await (await app.fetch(new URL(increment, url), { method: 'POST' })).json(), { value: 1 });
    assert.deepEqual(await document({ cookie: 'session=example' }), [null, '<output>1</output>']);
    assert.deepEqual(await document({}, '/?preview=1'), [null, '<output>1</output>']);
    await delay(1100);
    assert.deepEqual(await document(), ['STALE', '<output>0</output>']);
    const deadline = Date.now() + 5000;
    let rebuilt;
    do {
      await delay(20);
      rebuilt = await document();
    } while (rebuilt[1] !== '<output>1</output>' && Date.now() < deadline);
    assert.deepEqual(rebuilt, ['HIT', '<output>1</output>']);

    const update = await fetch(new URL(increment, url), { method: 'POST' });
    assert.deepEqual(await update.json(), { value: 2 });
    assert.deepEqual(await document(), ['MISS', '<output>2</output>']);

    const actor = new URL('/api/state', url);
    assert.deepEqual(await (await fetch(actor, { method: 'POST' })).json(), { count: 1, label: 'counter' });
    assert.deepEqual(await (await fetch(actor)).json(), { count: 1, label: 'counter' });
  });
}

test('SQLite Durable Object migrates old state and serializes concurrent writes', async t => {
  const { url } = await start('rust', t);
  const state = suffix => fetch(new URL(`/__state/${suffix}`, url));
  assert.equal((await state('seed')).status, 204);
  assert.deepEqual(await (await state('value')).json(), { count: 5, label: 'counter' });

  const increments = Array.from({ length: 6 }, () => state('value?increment=1'));
  const values = await Promise.all(increments.map(async response => (await (await response).json()).count));
  assert.deepEqual(values.sort((a, b) => a - b), [6, 7, 8, 9, 10, 11]);
  assert.equal((await state('value?increment=-1')).status, 400);
  assert.deepEqual(await (await state('value')).json(), { count: 11, label: 'counter' });
});
