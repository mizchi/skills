# Minimal Lean project

Copy this directory into a workspace with Elan available. From the copy, run:

```sh
lake build --wfail
```

The library proves that summing two concatenated lists of natural numbers gives the sum of the two totals. The build checks the concrete result `42` and fails if the theorem has any axiom dependencies. The example uses Lean's `#guard_msgs` with the output expected from the pinned toolchain.
