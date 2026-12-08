import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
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

async function applyDrizzleMigration(db, file) {
  const sql = await readFile(new URL(`./drizzle/${file}`, import.meta.url), 'utf8');
  const statements = sql.split('--> statement-breakpoint').map(statement => statement.trim()).filter(Boolean);
  await db.batch(statements.map(statement => db.prepare(statement)));
}

for (const language of Object.keys(native)) {
  test(`${language}: Better Auth session, D1 ownership and schema upgrade`, async t => {
    const origin = 'https://fixture.example.test';
    const database = { type: 'd1', id: 'auth-db' };
    const mf = new Miniflare({
      workers: [
        await worker({
          name: 'auth-front',
          compatibilityFlags: ['nodejs_compat'],
          env: {
            APP: { type: 'worker', worker: 'app' },
            DB: database,
            AUTH_ORIGIN: { type: 'text', value: origin },
            BETTER_AUTH_SECRET: { type: 'text', value: randomBytes(32).toString('hex') },
          },
        }, 'auth-worker.mjs', [['auth-worker.mjs', './.generated/auth-worker.mjs']]),
        await worker({ name: 'app', env: { DB: database } }, ...native[language]),
      ],
    });
    t.after(() => mf.dispose());
    const db = await mf.getD1Database('DB', 'auth-front');
    await applyDrizzleMigration(db, '0000_auth_and_counter.sql');
    const request = (path, init) => mf.dispatchFetch(new URL(path, origin), init);
    const counter = '/api/private/counter';
    assert.equal((await request(counter, { headers: { 'X-Verified-User-Id': 'forged' } })).status, 401);
    assert.equal((await (await mf.getWorker('app')).fetch(new URL(counter, origin))).status, 401);

    function authPost(path, body, headers = {}) {
      return request(`/api/auth/${path}`, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });
    }

    async function signIn(name) {
      const credentials = { email: `${name.toLowerCase()}@example.test`, password: 'test-only-password-A8!' };
      const signup = await authPost('sign-up/email', { name, ...credentials });
      assert.equal(signup.status, 200);
      const login = await authPost('sign-in/email', credentials);
      assert.equal(login.status, 200);
      assert.equal(login.headers.get('Cache-Control'), 'private, no-store');
      const cookie = login.headers.getSetCookie().find(value => value.includes('better-auth.session_token='));
      assert.ok(cookie);
      assert.match(cookie, /;\s*HttpOnly/i);
      assert.match(cookie, /;\s*Secure/i);
      return { id: (await login.json()).user.id, Cookie: cookie.split(';')[0] };
    }

    const alice = await signIn('Alice');
    const bob = await signIn('Bob');
    const write = (Cookie, Origin) => request(counter, { method: 'POST', headers: { Cookie, Origin } });
    assert.equal((await write(alice.Cookie, 'https://other.example.test')).status, 403);
    assert.equal((await request(counter, { method: 'POST', headers: { Cookie: alice.Cookie } })).status, 403);
    const incremented = await write(alice.Cookie, origin);
    assert.equal(incremented.status, 200);
    assert.equal(incremented.headers.get('Cache-Control'), 'private, no-store');
    assert.deepEqual(await incremented.json(), { value: 1 });
    const forged = await request(counter, { headers: { Cookie: bob.Cookie, 'X-Verified-User-Id': alice.id } });
    assert.deepEqual(await forged.json(), { value: 0 });

    await applyDrizzleMigration(db, '0001_add_counter_label.sql');
    const existing = await db.prepare('SELECT value, label FROM private_counter WHERE owner_id = ?')
      .bind(alice.id).first();
    assert.deepEqual(existing, { value: 1, label: 'counter' });
    assert.deepEqual(await (await write(bob.Cookie, origin)).json(), { value: 1 });

    const revoked = await authPost('sign-out', {}, { Cookie: alice.Cookie });
    assert.equal(revoked.status, 200);
    assert.equal((await request(counter, { headers: { Cookie: alice.Cookie } })).status, 401);
    assert.deepEqual(await (await request(counter, { headers: { Cookie: bob.Cookie } })).json(), { value: 1 });
  });
}
