---
name: nodejs
description: Use when setting up Node.js and TypeScript tooling with pnpm 12, Vite+, and tsrs, publishing npm packages with OIDC Trusted Publishing, or debugging node:sqlite with sqlite-vec.
---

# Node.js

| Task | Guide |
| --- | --- |
| Pin Node.js and pnpm, run lint and type checks, or bundle an app or library | [Node.js toolchain](references/toolchain.md) |
| Publish an npm package for the first time, register a trusted publisher, or automate tag-triggered releases | [npm publishing](references/npm-release/guide.md) · [日本語](references/npm-release/guide-ja.md) |
| Use sqlite-vec from Node.js or debug extension loading, vector rowids, or Vitest | [SQLite vector search](references/sqlite-vec/guide.md) |

Resolve scripts, workflow templates, and smoke projects relative to their guide directory.

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

In Node.js projects this includes `.skip`, `.todo` or a leftover `.only`, `vitest -u`, `@ts-ignore`, `@ts-expect-error` or `as any` on a new type error, `eslint-disable`, a lowered coverage threshold, and `--passWithNoTests`.
