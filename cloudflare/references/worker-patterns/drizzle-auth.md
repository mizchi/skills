# Drizzle migrations and Better Auth for MoonBit and Rust Workers

Drizzle owns the SQLite schema and generates SQL. The `cf` CLI tracks which
SQL files have been applied to D1. The auth Worker uses the Drizzle D1 adapter.
MoonBit and Rust use prepared statements against the same D1 database.
[Drizzle Kit generate](https://orm.drizzle.team/docs/drizzle-kit-generate) ·
[Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle)

## Generate and apply migrations

The smoke project pins Better Auth and its `auth` CLI at 1.7.29, Drizzle ORM
at 0.45.4 and Drizzle Kit at 0.31.11. Run these commands from
`assets/smoke` after changing the auth configuration or the application schema.
Keep the CLI schema options in sync with the auth Worker's plugins and options.

```sh
pnpm exec auth generate --config auth/schema-config.ts --output auth/auth-schema.ts --yes
pnpm exec drizzle-kit generate --name describe_schema_change
pnpm exec drizzle-kit check
pnpm exec cf d1 migrations apply "$D1_ID" --local --dir ./drizzle --persist-to .cloudflare/state
```

The Better Auth CLI emits the Drizzle table definitions. Drizzle Kit compares
those definitions and the application's tables to its last snapshot. Commit
the generated SQL and Drizzle's journal and snapshots. D1 tracks the applied
SQL separately in `d1_migrations`. Run one migration owner per database and
keep applied filenames and contents immutable. The auth Worker and the app
Worker both bind `DB` to the same database ID.
[Auth schema CLI config](assets/smoke/auth/schema-config.ts) ·
[App schema](assets/smoke/auth/app-schema.ts) ·
[Drizzle config](assets/smoke/drizzle.config.ts)

The first migration creates the Better Auth tables and a counter whose owner
references `user.id`. The second adds `label TEXT NOT NULL DEFAULT 'counter'`.
With `cf` 1.0.0-rc.9, local migration application preserved an existing counter
at `7` and returned `counter` for its new label. Reapplying returned an empty
list. This CLI version's local API does not implement `cf d1 query --local`.
Use a Worker with a D1 binding to query data in local tests. The workerd
tests exercise the same upgrade with a signed-in user.
[Initial migration](assets/smoke/drizzle/0000_auth_and_counter.sql) ·
[Additive migration](assets/smoke/drizzle/0001_add_counter_label.sql) ·
[Smoke test](assets/smoke/smoke.test.mjs)

## Worker boundary

The public Worker handles Better Auth at `/api/auth/*`. It serves same-origin
browser requests and looks up the session in D1 on protected requests.
`disableCookieCache: true` makes session revocation visible to the next
request. `disableRefresh: true` keeps this check read-only; the browser can
refresh its session through the auth endpoint. The sample checks `Origin` on
protected POST requests and sets `Cache-Control: private, no-store` on auth
and protected responses. `AUTH_ORIGIN` is the serialized public origin
including scheme and any non-default port. Use a Worker secret for
`BETTER_AUTH_SECRET` and enable `nodejs_compat` for the auth Worker.
[Auth Worker source](assets/smoke/auth/worker.ts) ·
[Better Auth session management](https://better-auth.com/docs/concepts/session-management)

The auth Worker removes the browser's credential headers and overwrites
`X-Verified-User-Id` before calling `APP.fetch()`. Only the gateway can vouch
for this header. Set `workersDev: false` and `previewUrls: false` on the
app Worker and leave its public routes and custom domains unset. Bind
`APP: bindings.worker({ worker: 'native-app' })` on the gateway with cf,
and grant access to callers allowed to assert identity. For a single-Worker
setup, pass the verified user ID as an argument into MoonBit or Rust instead
of passing it through HTTP headers.
[Cloudflare Service Bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/) ·
[cf configuration](../deploy/references/cf/configuration.md)

Both native handlers bind the verified ID to the owner condition and return
`{ value: number }`. The write increments atomically with
`INSERT ... ON CONFLICT ... DO UPDATE ... RETURNING`. The tests exercise
anonymous requests, two logged-in users, a spoofed owner header, a cross-origin
POST, and replay of a revoked session cookie.
[MoonBit handler](assets/smoke/src/counter.mbt) ·
[Rust handler](assets/smoke/rust/src/lib.rs)

## Browser sign-in

Mount the SPA and its API on the same origin. The browser auth client can sign
in and sign out at the Better Auth endpoints. Use the app's OpenAPI client
or same-origin fetch for protected API calls; the browser sends the session
cookie.
[Better Auth client setup](https://better-auth.com/docs/installation#create-client-instance) ·
[CSR and browser helpers](guide.md#csr-and-browser-helpers)
