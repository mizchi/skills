---
name: lean
description: Write and check Lean 4 code and proofs, maintain a pinned Elan and Lake project, and audit theorem statements and axiom dependencies. Use for .lean files, lean-toolchain, lakefile, or failing Lean builds and proofs.
---

# Lean 4

Read `lean-toolchain`, the Lake configuration, and `lake-manifest.json` if present. Keep the project's compiler and dependency revisions while diagnosing a failure. An editor session, a standalone `lean` command, and the project's Lake environment can resolve different imports. Reproduce from the project root using the same toolchain and imports as CI.

```sh
lean --version
lake build
lake env lean path/to/Module.lean
```

Build imported local libraries before checking a single edited module. For a small new project, copy the [minimal Lake project](assets/minimal-project/README.md). It uses Lean's standard environment, pins Lean 4.36.0, and checks a theorem and a concrete result during the build.

## Check the statement and the proof

1. State what the theorem guarantees and record its assumptions. Check whether its types and hypotheses express the intended property. Exercise a concrete instance and check where the implementation and the model can differ, such as `Nat` versus bounded machine arithmetic.
2. Inspect the failing goal and local hypotheses. Break the proof into named lemmas when they express reusable facts. Prefer targeted simplification or rewrites when the key lemma is known. Recheck using the project's real imports.
3. Treat unresolved `sorry` warnings as failures in the proof gate. Use `lake build --wfail` where the project can gate all warnings. Inspect `#print axioms Namespace.theoremName` for each theorem you report. Reject `sorryAx` and unexpected project or dependency axioms. Report accepted dependencies against the project's proof policy. [Lean axiom dependencies](https://lean-lang.org/doc/reference/latest/Axioms/)
4. If the theorem is intended to cover application behavior, exercise the concrete behavior in the implementation as well. Record which definition and inputs the proof covers.

Commit the Lake manifest when the project uses it to lock dependencies. Run `lake update` for an intentional dependency change, and inspect any resulting toolchain or manifest change. [Lake reference](https://lean-lang.org/doc/reference/latest/Build-Tools-and-Distribution/Lake/)

Use `formal` when choosing a verification method, defining what a model should catch, or reviewing drift against a specification. Use `zed` for Lean language-server and editor extension work.

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

In Lean this includes `sorry`, a new `axiom`, and a weaker theorem statement or an extra hypothesis. A proof of a weakened statement is not a proof of the original; report the gap instead.
