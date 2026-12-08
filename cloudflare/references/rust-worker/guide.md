# Rust Workers with cf

Use the `worker` crate for the Worker entrypoint and Cloudflare bindings.
`worker-build` compiles the crate for WebAssembly and emits the JavaScript
entrypoint that loads it. Point `cf` at that generated entrypoint. Keep one
Cargo lockfile and pin the Rust toolchain in the app repository.
[Cloudflare Rust guide](https://developers.cloudflare.com/workers/languages/rust/) ·
[workers-rs](https://github.com/cloudflare/workers-rs)

## Minimal Worker

This example uses Rust 1.100.0, `worker` and `worker-build` 0.9.0,
Node.js 24.22+, pnpm 12, `cf` 1.0.0-rc.9 and Wrangler 4.171.1. The
commands run from the same directory as `Cargo.toml` and `cloudflare.config.ts`.

```toml
# rust-toolchain.toml
[toolchain]
channel = "1.100.0"
targets = ["wasm32-unknown-unknown"]
```

```toml
# Cargo.toml
[package]
name = "rust-worker-example"
version = "0.1.0"
edition = "2024"
publish = false

[lib]
crate-type = ["cdylib"]

[dependencies]
worker = "=0.9.0"
```

```rust
// src/lib.rs
use worker::{Context, Env, Method, Request, Response, Result, event};

#[event(fetch)]
async fn fetch(request: Request, _env: Env, _ctx: Context) -> Result<Response> {
    match (request.method(), request.path().as_str()) {
        (Method::Get, "/healthz") => Response::ok("ok"),
        _ => Response::error("Not found", 404),
    }
}
```

```ts
// cloudflare.config.ts
import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'rust-worker-example',
    entrypoint: './build/index.js',
    compatibilityDate: '2026-11-27',
  },
});
```

```ts
// wrangler.config.ts
import { defineWranglerConfig } from 'wrangler/experimental-config';

export default defineWranglerConfig({});
```

The Wrangler adapter config selects the bundler. This example runs the
Rust build explicitly before invoking cf. When Rust changes, rebuild the
crate before rerunning cf or letting the dev server reload its JS entry.
A fresh install of a recent release candidate can be rejected by pnpm's
`minimumReleaseAge`. Use matching cf and Wrangler versions allowed by the
project's dependency policy.
[cf project commands](https://developers.cloudflare.com/cf/projects/) ·
[cf configuration reference](../deploy/references/cf/configuration.md)

```sh
pnpm init
pnpm add -D cf@1.0.0-rc.9 wrangler@4.171.1
cargo generate-lockfile
cargo install worker-build --version 0.9.0 --locked --root .tools
.tools/bin/worker-build --release --no-opt . -- --locked
pnpm exec cf build
pnpm exec cf dev -- --ip 127.0.0.1 --port 8787
```

From another terminal, `curl -i http://127.0.0.1:8787/healthz` should return
`200` with body `ok`. An unknown path should return `404`.

With these versions, `worker-build` emits `build/index.js` beside
`build/index_bg.wasm`. Keep the two files together. `cf build` produces
`.cloudflare/output/v1/` containing the Worker module graph. When a build
passes but a request fails, check the entry module, its referenced Wasm module
and the binding names in the generated Worker manifest. `cf dev` runs the
project's development server. For a release-artifact test, load the emitted
manifest and modules into local workerd.

## Bindings and routing

| Feature | Rust entry and Cloudflare configuration |
| --- | --- |
| Routing | Use `#[event(fetch)]` with a match or `worker::Router`. A full-stack app can pass requests to Axum with the `worker` crate's `http` feature. |
| D1 | Enable the crate's `d1` feature and declare `DB: bindings.d1({ id: ... })` under `worker.env`. Access it with `env.d1("DB")?`; prepare and bind inputs. Apply SQL via the database's existing migration owner and verify a read and a write on a local D1. |
| Durable Objects | Use `env.durable_object("STATE")?.get_by_name(name)?` and call the stub. Keep namespace identity, class migrations and the stored state format when replacing a Worker. An existing DO can live in a separate Worker. |
| Worker-to-Worker calls | Use a Cloudflare Service Binding when sharing an auth gateway, stateful service, or other existing Worker. Define the HTTP request and response at that boundary. |

[D1 and DO code](../worker-patterns/assets/smoke/rust/src/lib.rs) ·
[Local binding tests](../worker-patterns/assets/smoke/smoke.test.mjs) ·
[Schema and auth migration](../worker-patterns/drizzle-auth.md) ·
[Portability design](../worker-patterns/portability.md)

For a native Rust app, keep the app's routing and business logic in Rust.
At the public entrypoint, handle credentials and mark public HTML routes
explicitly before adding cache revalidation. Keep Pages clients on their
existing navigation and action protocol when migrating a Void app.
[Public HTML cache example](../worker-patterns/guide.md#html-revalidation) ·
[Void replacement contracts](../void/references/effect-contracts.md)

## Leptos SSR and hydration

The [Leptos 0.8 Axum starter](https://github.com/leptos-rs/start-axum/blob/main/Cargo.toml)
separates the `ssr` and `hydrate` features. When adapting this split to a
Worker, keep the two Wasm outputs separate.

1. Build the Worker with `worker-build` and the app's `ssr` feature. Point
   the cf entrypoint at the generated server module. Keep D1 access on this side.
2. Build the browser library with `hydrate`. Serve its JavaScript and Wasm
   through [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).
   Match the public paths to the URLs generated by `HydrationScripts` in
   the [Leptos HTML shell](https://github.com/leptos-rs/start-axum/blob/main/src/app.rs).
3. Check the initial HTML with JavaScript disabled. Then enable JavaScript,
   reload and click the starter's counter button. Verify that the count
   changes without a page reload. If it stays unchanged, check both asset
   requests and the browser console.

## Verification

The inline example was built with the pinned cf and Wrangler versions
already installed. Both `cf dev` and the `cf build` artifact loaded in local workerd
returned `200 ok` for `GET /healthz` and `404` for `GET /missing`.
The artifact's module manifest included the server Wasm.
