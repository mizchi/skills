# OxCaml language and performance

Inspect the exact compiler before adapting an extension. Modes constrain how a value can be used, such as its lifetime with `local` and cross-domain transfer with `portable`. Layouts describe runtime representation, such as the representation of `float#`. Use the target compiler's diagnostic test for any behavior that depends on a mode. [Modes](https://oxcaml.org/documentation/modes/intro/) · [Kinds and layouts](https://oxcaml.org/documentation/kinds/intro/)

## Check locality with a small program

A `stack_` value stays within its region. Pass it to an argument annotated `@ local`. Use `[@nontail]` on the call if the caller's region must remain live across it. Return the computed result. Exercise a negative case that returns the local value itself, and check for the locality diagnostic in addition to a nonzero exit. [Upstream Cram example](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/test/main.t)

The bundled [locality example](../assets/locality.ml) has no Dune or library dependencies. With the intended OxCaml switch active, set `skill_dir` to the installed skill directory and run:

```sh
(
  set -eu
  work=$(mktemp -d)
  trap 'rm -rf -- "$work"' EXIT
  cp "$skill_dir/assets/locality.ml" "$work/"
  cd "$work"
  ocamlopt -o locality locality.ml
  test "$(./locality)" = 42
)
```

## Measure the change

- Use the same workload, build profile, and concurrency before and after. Measure elapsed time and CPU time separately. If allocation is the question, compare differences of `Gc.allocated_bytes ()` over the same number of calls and verify that the checksums agree.
- Investigate short-lived tuples with `stack_`; consider unboxed `float#` or `int64#` for numeric hot loops. Convert to the existing public representation at boundaries. When comparing allocations in a microbenchmark, preserve relevant function boundaries if Flambda 2 otherwise eliminates the work you are measuring.
- Use native `[@zero_alloc]` where code needs an allocation contract. Use `strict` when exceptional paths must satisfy it, or `opt` with `-zero-alloc-check all` when the assertion depends on optimization. Record the actual build flags. [Allocation checks](https://oxcaml.org/documentation/miscellaneous-extensions/zero_alloc_check/)
- For a CPU-bound reduction, use `Domain.Safe.spawn` with a portable worker and immutable input. Accumulate independent ranges and join once. Test partition boundaries and the same result with one and multiple domains. Include spawn/join cost if the measured program pays it and use a worker pool for repeated requests when the measurements justify it. [Parallel implementation and measurements](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/performance.md)
