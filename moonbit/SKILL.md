---
name: moonbit
description: Use when writing, testing, benchmarking, profiling, or upgrading MoonBit code, configuring MoonBit with Nix, publishing Wasm skills to the MoonBit Skills Marketplace, or binding browser, Node.js, Deno, or npm APIs through extern "js".
---

# MoonBit

Check the project's compiler version, then read the guide for the task. Resolve example and script paths from the guide's directory.

| Task | Guide |
| --- | --- |
| Write MoonBit code, navigate with moon ide, test packages, use mbtx, or publish a Wasm skill | [Language and tooling](references/practice/guide.md) |
| Benchmark a function or executable, compare backends, or investigate CPU and memory costs | [Performance measurement](references/practice/reference/performance.md) |
| Upgrade an existing project or check which compiler introduced a change | [Upgrade workflow](references/practice/reference/upgrading.md) and [release baseline](references/practice/reference/updates.md) |
| Bind JavaScript APIs, bridge Promises, or export JS and TypeScript interfaces | [JavaScript bindings](references/js-binding/guide.md) |
| Bind native C libraries or configure a MoonBit toolchain with Nix | [Native FFI](references/practice/reference/ffi-native.md) and [Nix](references/practice/reference/nix.md) |

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

In MoonBit this includes running `moon test -u` over a failing `inspect` snapshot without reading the diff, and deleting an assertion. When `moon test -u` fills a new empty `content=""`, check the filled value before keeping it.
