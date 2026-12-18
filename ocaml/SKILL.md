---
name: ocaml
description: Develop and test OCaml projects with opam and Dune. Use for compiler switches, Cram and QCheck tests, CLI and Eio boundaries, or Wasm_of_ocaml.
---

# OCaml

Start with the project's opam switch or lockfile, `dune-project`, and existing check commands. Read the installed compiler version and configuration before diagnosing a syntax, PPX, or backend failure. Put compiler-specific code behind a module interface when code must run on multiple compilers or backends.

For a new executable, copy the [minimal Dune project](assets/minimal-project/README.md). It includes a Cram test and uses only the standard library.

| Task | Guide |
| --- | --- |
| Lay out a Dune project, run dependency-aware tests, or generate test rules | [Dune projects and incremental tests](references/dune.md) |
| Set up a switch, check formatting and warnings, measure build reuse, or collect coverage | [Toolchain and checks](references/toolchain.md) |
| Design a CLI, share domain logic with an Eio server, or run a Wasm target | [Application boundaries](references/applications.md) |

For OxCaml compiler extensions, use the [OxCaml skill](https://github.com/mizchi/skills/tree/main/oxcaml).

For a behavior change, use the cheapest test that observes it. Use Dune Cram for command output, exit status, and expected compiler rejections. Use QCheck2 for domain invariants and save a failing seed. Test the same inputs on each supported backend when changing a shared interface or a numeric boundary.

Let Dune select which test actions to rerun from their declared dependencies. Give fixture-reading actions the full set of inputs, including imports, and run them against those inputs in a sandbox. For an explicit execution of the entire suite, use `dune build --force @runtest`.

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

In OCaml this includes `dune promote` without reading the diff, a new `[@warning "-N"]` attribute, and a disabled or shrunk QCheck property.

Adapted from the [play-oxcaml playground at `687efe3`](https://github.com/mizchi/play-oxcaml/tree/687efe34d601faabc13d638f046a8335964a6b46). [日本語](SKILL-ja.md)
