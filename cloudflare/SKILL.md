---
name: cloudflare
description: Use when building Void and Vite+ apps, deploying Cloudflare Workers with cf, configuring Access or CI rollback, bundling MoonBit or Rust Workers, validating D1 bindings, or setting up Workers OpenTelemetry and utels.
---

# Cloudflare

Choose the guide for the task. Resolve assets and scripts from the guide's directory.

| Task | Guide |
| --- | --- |
| Build a full-stack app with Void, React Pages, Vite+ and D1 | [Void](references/void/guide.md) · [日本語](references/void/guide-ja.md) |
| Deploy Workers or static sites, migrate Wrangler configuration, or look up a platform binding | [Deployment and platform reference](references/deploy/guide.md) |
| Build MoonBit or Rust servers on cf with typed routes, D1, Durable Objects, auth, or HTML revalidation | [Native Worker patterns](references/worker-patterns/guide.md) |
| Build and run a Rust Worker with worker-build and cf, including Leptos SSR and hydration | [Rust Worker](references/rust-worker/guide.md) |
| Gate a Worker behind Cloudflare Access with an email policy or service token | [Access applications](references/access-app-setup/guide.md) |
| Bundle MoonBit output with a TypeScript Worker entry and validate the Vite build | [MoonBit Worker bundles](references/mbt-worker-bundle/guide.md) |
| Configure GitHub Actions CD, smoke checks, D1 migrations and traffic rollback | [Workers deployment and rollback](references/workers-cd-rollback/guide.md) |
| Validate generated MoonBit D1 bindings for BigInt conversion and placeholder styles | [D1 code generation](references/d1-sqlc/guide.md) |
| Instrument the Worker fetch boundary and D1 queries with OTLP | [Worker telemetry](references/workers-otel-utels/guide.md) |
| Register an utels project and pass its ingest token to a Worker secret | [utels bootstrap](references/utels-bootstrap/guide.md) |
