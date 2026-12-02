---
name: ocaml
description: Develop and test OCaml or OxCaml projects with opam and Dune. Use for compiler switches, Cram and QCheck tests, CLI and Eio boundaries, Wasm_of_ocaml, or OxCaml locality, unboxed values, and Domain parallelism.
---

# OCaml and OxCaml

Start with the project's opam switch or lockfile, `dune-project`, and existing check commands. Read the installed compiler version and configuration before diagnosing a syntax, PPX, or backend failure. Keep portable domain code usable with stock OCaml when multiple compilers or backends need it. Put compiler-specific code behind a module interface and record any modes required by callers in the `.mli`.

For a new executable, copy the [minimal Dune project](assets/minimal-project/README.md). It includes a Cram test and uses only the standard library.

| Task | Guide |
| --- | --- |
| Set up a switch, check formatting and warnings, measure build reuse, or collect coverage | [Toolchain and checks](references/toolchain.md) |
| Design a CLI, share domain logic with an Eio server, or run a Wasm target | [Application boundaries](references/applications.md) |
| Use modes, allocation checks, unboxed numbers, or parallel Domains | [OxCaml language and performance](references/oxcaml.md) |

For a behavior change, use the cheapest test that observes it. Use Dune Cram for command output, exit status, and expected compiler rejections. Use QCheck2 for domain invariants and save a failing seed. Test the same inputs on each supported backend when changing a shared interface or a numeric boundary.

Adapted from the [play-oxcaml playground at `687efe3`](https://github.com/mizchi/play-oxcaml/tree/687efe34d601faabc13d638f046a8335964a6b46). [日本語](SKILL-ja.md)
