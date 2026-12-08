# Native Worker patterns for MoonBit and Rust

Keep the Worker entry, routes, data model, and deployment config in the app.
Use Cloudflare bindings directly. The two optional helpers below handle public
HTML revalidation and a versioned Durable Object value.

For an existing Void app, check its [side-effect contracts](../void/references/effect-contracts.md)
before moving traffic and persistent data to a native Worker.
Use the [portable Worker design](portability.md) to decide what stays fixed while
changing the app implementation.

## Routing and contracts

Register routes in the language's HTTP router. Decode and validate requests
at the HTTP boundary and pass typed values into application methods. When
publishing clients, derive OpenAPI or JSON Schema from one route and DTO
contract. Keep input validation at runtime for callers outside the type system.

- **MoonBit:** export a JS-callable handler returning `Promise[Response]`
  with `@js_async.Promise::from_async`. The JS Worker entry exports it as
  `fetch`. Use a programmatic router for a larger route table.
  [MoonBit routes](assets/smoke/src/counter.mbt) ·
  [Worker entry](assets/smoke/moonbit-worker.mjs) ·
  [MoonBit bundling guide](../mbt-worker-bundle/guide.md)
- **Rust:** export `#[event(fetch)]` with `worker`. Use Axum if the routing
  or middleware needs it. `utoipa-axum::OpenApiRouter` can produce OpenAPI
  from the same route registration.
  [Rust build and local development](../rust-worker/guide.md) ·
  [Rust routes](assets/smoke/rust/src/lib.rs) ·
  [Cloudflare Rust guide](https://developers.cloudflare.com/workers/languages/rust/) ·
  [utoipa-axum](https://docs.rs/utoipa-axum/latest/utoipa_axum/)

The example contract uses `GET /api/count` and `POST /api/increment` for
JSON `{ value: integer }`, and `GET /` for HTML. The local test sends the
same requests to both builds. Generate the browser/client types with
`pnpm exec openapi-typescript counter.openapi.json -o .generated/counter.d.ts`.
The typed `openapi-fetch` client checks paths, methods, and returned JSON
types. `just check-contract` checks the sample and its type errors.
[Shared OpenAPI contract](assets/smoke/counter.openapi.json) ·
[Typed client](assets/smoke/client.typecheck.ts)

## CSR and browser helpers

Void supports an independent SPA calling its API through `fetch` from
`void/client`. Its generated types cover paths, methods, parameters, request
bodies and responses. Void Pages adds client navigation and prefetch through
`Link`, and action submission, pending state and field errors through
`Form` and `useForm`. Those helpers speak the Pages loader/action protocol.
[Void typed fetch](https://void.cloud/guide/typed-fetch) ·
[Pages navigation](https://void.cloud/guide/pages-routing/overview) ·
[Pages forms](https://void.cloud/guide/pages-routing/actions-and-forms)

For a MoonBit or Rust API, let the SPA's router own the browser URLs. Use
the OpenAPI client for API calls and the browser framework for navigation,
prefetch and form state. With Cloudflare Static Assets, configure
`worker.assets.notFoundHandling: 'single-page-application'` to serve the
SPA shell on deep links and `worker.assets.runWorkerFirst: ['/api/*']`
to keep API paths on the Worker. Build the frontend assets through the
Vite integration and serve the app and its cookie-backed API on the same
origin.
[Cloudflare SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) ·
[cf asset configuration](../deploy/references/cf/configuration.md) ·
[Browser sign-in](drizzle-auth.md#browser-sign-in)

## D1 migrations and bindings

Declare the binding in `cloudflare.config.ts`. The MoonBit entry casts the
environment value to `D1Database`; Rust uses `env.d1("DB")?`. Use prepared
statements and bind user input. The example uses one `UPDATE ... RETURNING`
for each increment. [D1 prepared statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/)

```ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'example',
    compatibilityDate: '2026-11-27',
    entrypoint: './moonbit-worker.mjs',
    env: { DB: bindings.d1({ name: 'example', id: 'REPLACE_WITH_D1_ID' }) },
  },
});
```

For Rust use the `worker-build` output `./rust/build/index.js` and cf's
Wrangler bundler path. For MoonBit build the ESM module with
`moon build --target js --release` before `cf build`. Use the MoonBit
bundling guide if the app already uses Vite or an older async runtime.
[cf configuration](../deploy/references/cf/configuration.md)

Keep one migration history per database. The schema tool can generate reviewed
SQL, or the app can maintain SQL directly. Generate query types from SQL where
useful. Keep applied SQL immutable and test fresh installations and upgrades
with populated data. The local cf CLI takes the database ID and a state
directory. Applying the fixture SQL twice with cf 1.0.0-rc.9 applied one file
on the first run and returned an empty list thereafter.
[Fixture SQL](assets/smoke/0001_counter.sql) · [MoonBit D1 code generation](../d1-sqlc/guide.md)

```sh
pnpm exec cf d1 migrations list "$D1_ID" --local --dir ./migrations --persist-to .cloudflare/state
pnpm exec cf d1 migrations apply "$D1_ID" --local --dir ./migrations --persist-to .cloudflare/state
```

For a Drizzle-owned schema, generate SQL with Drizzle Kit and pass its output
directory to cf. MoonBit and Rust query the resulting D1 schema with bound
parameters. The example upgrades a populated table and checks existing data
and the new column default.
[Drizzle and Better Auth example](drizzle-auth.md)

## Durable Objects

Declare a namespace binding and a SQLite-backed class export. The class
declaration controls the Cloudflare namespace lifecycle. The version stored
with the value controls the application's state format.
[Cloudflare class exports](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/) ·
[SQLite-backed storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)

With cf 1.0.0-rc.9, import `bindings` and `exports` from `cf/config`.
For a Worker named `example` that exports the `CounterState` class, add
these fields to its `worker` config, alongside the other bindings.

```ts
exports: { CounterState: exports.durableObject({ storage: 'sqlite' }) },
env: { STATE: bindings.durableObject({ worker: 'example', exportName: 'CounterState' }) },
```

The examples forward to a named object's HTTP entry. MoonBit uses
`objects.get_by_name(name).fetch(request.as_any()).cast()`.
Rust uses `env.durable_object("STATE")?.get_by_name(name)?.fetch_with_request(request).await`.
Use RPC methods where both sides have compatible bindings. If an object name
identifies a user's resource, authorize the operation before looking up the stub.
[MoonBit example](assets/smoke/src/counter.mbt) · [Rust example](assets/smoke/rust/src/lib.rs)

[updateVersionedState](assets/versioned-state.mjs) applies ordered migrations
to `{ version, value }` and persists the next value inside
`ctx.storage.transaction()`. Migrations and transitions must be deterministic
because the callback can retry. Keep external effects outside the transaction.
Append new versions and reject unknown future versions. Native implementations
can use the storage transaction bindings in either SDK. For state spread across
rows, use SQLite and version the schema. [Local Durable Object example](assets/smoke/fixture.mjs)

## HTML revalidation

Use [servePublicHtml](assets/html-swr.mjs) around an explicitly public document
route. The renderer returns a standard `Response`. A fresh hit returns
immediately, a stale hit inside the stale window triggers rendering via
`ctx.waitUntil()`, and a miss renders inline. Include a new build ID on each
deployment so cached HTML and its assets come from the same build.

The helper bypasses credentialed requests, queries, ranges, and conditional
requests. It stores status-200 HTML and honors `Set-Cookie`, `Vary`, and
private cache directives. Select routes whose HTML is public and stable across
viewers. This policy applies without depending on a renderer's client navigation
protocol.

After a committed write, delete the matching `htmlCacheKey(url, buildId)`
if the next request in that location should render again. Cache API storage
and deletion are colo-local. An in-flight refresh can repopulate a deleted
key. For cross-colo coordination, put an authoritative generation in the key.
For a shared stale tier, use KV when its propagation delay is acceptable or
R2 with explicit TTL metadata. The helper implements the local tier.
[Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) ·
[KV consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/) ·
[Void's two-tier implementation](../void/references/ssr-isr.md)

## Authentication and operations

Pass verified identity into handlers. For a workforce app, validate the
Cloudflare Access JWT with the configured issuer, audience, and signing keys.
MoonBit's Access helpers extract header values; session or JWT verification
runs at the boundary. A dedicated auth Worker can pass verified identity
through a trusted binding for use by either language.
[Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) ·
[Access application setup](../access-app-setup/guide.md)

The Better Auth example handles end-user sign-in on a same-origin Worker,
verifies the D1 session, and forwards the verified identity over a Service
Binding. Both native handlers use that identity to scope their D1 queries.
Keep private responses and mutation requests outside shared HTML caching.
KV, R2 and Queue operations can use the standard bindings configured in cf.
[Better Auth and Service Bindings](drizzle-auth.md) ·
[workers-rs](https://github.com/cloudflare/workers-rs) ·
[cloudflare-mbt](https://github.com/mizchi/cloudflare-mbt) ·
[Cloudflare binding reference](../deploy/guide.md)

Use cf builds and deployments, Cloudflare Worker versions and rollback, and
Cloudflare account roles or Access for operators. Application-version
rollback and database-migration rollback have separate procedures.
[Deployment and rollback](../workers-cd-rollback/guide.md)

## Local verification

Use Node.js 24.22+, pnpm 12, MoonBit's JS target, and Rust 1.100 with
`wasm32-unknown-unknown` and `worker-build 0.9.0`. Set `WORKER_BUILD` to
the executable's path if it lives outside PATH.

```sh
cd cloudflare/references/worker-patterns/assets/smoke
pnpm install --frozen-lockfile
just test
```

The smoke suite runs each compiled Worker in local workerd with real D1 and
Durable Object bindings. It checks public SSR, stale refresh, explicit
purge, cookie/query bypass, and named object fetch from both runtimes.
The object test upgrades a version-0 value, then checks six concurrent writes
and a failed transition. Both language entrypoints also passed a separate
`cf build` check and returned the updated D1 value from those Build Output
artifacts in local workerd. For each language, the auth test checks sign-in,
cookie flags, same-origin writes, owner isolation, a populated D1 upgrade and
session revocation. The smoke test uses local workerd.
[Smoke test](assets/smoke/smoke.test.mjs)
