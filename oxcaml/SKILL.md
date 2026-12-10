---
name: oxcaml
description: Develop and optimize with the OxCaml compiler. Use for OxCaml switches, modes and locality, borrow_, unboxed layouts, zero_alloc, SIMD, probes, or domain-safe sharing and Capsules.
---

# OxCaml

Start with the project's pinned compiler, `ocamlopt -config`, and native build flags. Compile a small reproducer with that toolchain and include a rejected case when relying on a static guarantee. State the modes, kinds, and allocation contracts that callers depend on in the `.mli`.

| Task | Guide |
| --- | --- |
| Set up the compiler, formatter, or compatible PPX packages | [OxCaml toolchain](references/toolchain.md) |
| Use locality, borrowing, stack allocation, domain parallelism, or Capsule | [OxCaml language and performance](references/oxcaml.md) |
| Choose a data layout or preserve a representation through a signature | [Data layouts and iteration](references/oxcaml_layouts.md) |
| Check allocation contracts, add probes, or compose module interfaces | [Compiler checks and module composition](references/oxcaml_extensions.md) |
| Measure allocation, code generation, or latency on a real workload | [Measured optimization practices](references/oxcaml_performance.md) |

Start with equivalent observable behavior and ownership when comparing a hot path. Measure through the real caller and keep raw results for throughput, allocation, and memory claims.

Use the [OCaml skill](https://github.com/mizchi/skills/tree/main/ocaml) for general Dune, testing, CLI, Eio, and Wasm workflows. [日本語](SKILL-ja.md)
