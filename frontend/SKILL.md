---
name: frontend
description: Use for initial, targeted, or weekly frontend reviews covering CI bottlenecks, TypeScript and code hygiene, dependencies and CVEs, Vitest and Playwright coverage, frontend security, client state, or React hooks, rendering, Suspense, and context.
---

# Frontend review

Choose the guide for the requested review. For a weekly review, follow the weekly guide's order.

| Task | Guide |
| --- | --- |
| Produce an initial scorecard and classify the application | [Triage](references/triage.md) |
| Investigate slow or flaky CI and find bottleneck steps | [CI](references/ci.md) |
| Review TypeScript strictness, lint, dead code, and duplication | [Code hygiene](references/hygiene.md) |
| Review dependency freshness, advisories, and library adoption | [Dependencies](references/dependencies.md) |
| Review unit tests, coverage, Playwright, and visual regression | [Testing](references/testing.md) |
| Review HTML sinks, authentication, authorization, and public configuration | [Security](references/security.md) |
| Review state ownership, stores, selectors, and cache invalidation | [State](references/state.md) |
| Profile rendering, memoization, and large lists | [Rendering performance](references/performance.md) |
| Review React hooks, Context, Suspense, and React Server Components | [React](references/react.md) |
| Review component responsibilities, imports, and architecture | [Frontend architecture](references/architecture.md) |
| Review CI/CD, releases, and the KPI ratchet | [Frontend operations](references/operations.md) |
| Run the weekly review and compare KPIs and repeat findings | [Weekly review](references/weekly.md) |

The [collection contract](references/collection-contract.md) defines the bundled scripts and how to read their reports. Resolve `scripts/` in the guides from the directory containing this `SKILL.md`. Pass the client repository as `--repo`.
