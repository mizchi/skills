---
name: otel
description: Use when designing OpenTelemetry traces, metrics, or logs, choosing span attributes, propagation, or sampling, or setting up the Node.js SDK and debugging missing spans after ESM or esbuild bundling.
---

# OpenTelemetry

| Task | Guide |
| --- | --- |
| Choose signals and design spans, context propagation, sampling, and OTLP export | [Core patterns](references/core.md) |
| Initialize the Node.js SDK, instrument ESM or esbuild bundles, and verify export and shutdown | [Node.js](references/node.md) |

The [Node.js smoke project](assets/smoke/package.json) pins a tested SDK and API combination. Use the `cloudflare` skill's Worker telemetry guide for Workers and D1.
