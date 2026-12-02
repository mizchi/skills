---
name: database
description: Use when linting sqlc-style query catalogs, comparing SQLite or Cloudflare D1 query plans, auditing indexes and possible N+1 queries, or screening MoonBit, TypeScript, or Rust code for unsafe SQL construction.
---

# Database review

| Task | Guide |
| --- | --- |
| Lint a named SQL catalog for duplicate names, missing semicolons, broad selects, and wildcard patterns | [Catalog lint](references/lint.md) |
| Diff SQLite or D1 EXPLAIN QUERY PLAN output against a baseline | [Query plans](references/query-plans.md) |
| Check index coverage, foreign-key dependencies, and possible N+1 query loops | [Schema](references/schema.md) |
| Review parameter binding, screen host code for unsafe SQL construction, and set up secretlint | [SQL security](references/security.md) |

Run the bundled Node.js 24+ scripts from `scripts/` next to this `SKILL.md`. Provide the project paths described in the selected guide. For post-generation verification of MoonBit D1 bindings and placeholder styles, use the `cloudflare` skill’s D1 code-generation guide.
