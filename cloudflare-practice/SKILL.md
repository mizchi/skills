---
name: cloudflare-practice
description: Use when deploying Cloudflare Workers with cf, configuring Access applications, bundling MoonBit Workers, setting up CI traffic rollback, or instrumenting Worker and D1 requests with OpenTelemetry.
---

# Cloudflare practice

Choose the guide for the operation at hand. Asset and script paths in each guide are relative to its directory.

| Task | Guide |
|---|---|
| Deploy Workers or static sites, migrate Wrangler configuration, or look up a platform binding | [Deployment with cf and platform references](references/deploy/guide.md) |
| Gate a Worker behind Cloudflare Access with an email policy or service token | [Access applications](references/access-app-setup/guide.md) |
| Bundle MoonBit output with a TypeScript Worker entry and validate the Vite build | [MoonBit Worker bundles](references/mbt-worker-bundle/guide.md) |
| Configure GitHub Actions CD, smoke checks, D1 migrations and traffic rollback | [Workers deployment and rollback](references/workers-cd-rollback/guide.md) |
| Instrument the Worker fetch boundary and D1 queries with OTLP and utels | [Worker telemetry](references/workers-otel-utels/guide.md) |
