# OxCaml language and performance

Start with `ocamlopt -version`, `ocamlopt -config`, and the workspace's native
build flags. Documentation can be ahead of the compiler or its backend.
Compile the intended code on the target, including a small rejection case
when relying on a static guarantee. Modes constrain use, such as lifetime
and sharing. Kinds describe representation and other type properties that
affect mode crossing. Keep these guarantees visible in public signatures.
[Documentation](https://oxcaml.org/documentation/) · [Modes](https://oxcaml.org/documentation/modes/intro/) · [Kinds](https://oxcaml.org/documentation/kinds/intro/)

Use [Data layouts and iteration](oxcaml_layouts.md) for packed arrays,
abstract kinds, block indices, labeled unboxed tuples, and comprehensions.
Use [Compiler checks and module composition](oxcaml_extensions.md) for
allocation contracts, tracing, polymorphic callbacks, and module interfaces.
Use [Measured optimization practices](oxcaml_performance.md) to compare
allocation, generated code, and latency on a real hot path.

## Check a heap allocation budget with `zero_alloc`

- Place `let[@zero_alloc]` on the native function and publish
  `val f : ... [@@zero_alloc]` where callers rely on it. Apply the function
  at the declared arity. Partial application can allocate a closure, and the
  checker conservatively treats unresolved indirect calls as allocating.
- Use `strict` when exceptional paths are part of the budget. The relaxed
  check can omit paths ending in an escaping exception raised with a
  backtrace. Catching the exception or returning a boxed `Error` puts that
  allocation on a normal return path. Keep the checked kernel small when
  its caller has to construct diagnostics.
- Local allocation is permitted. Polls can still be safepoints. Use
  `-zero-alloc-check all` with the intended optimization flags for
  `[@zero_alloc opt]`. Keep `assume` out of measured contracts. Change a
  probe to return a newly allocated pair and check that the compiler rejects
  it for allocation. [Zero allocation checker](https://oxcaml.org/documentation/miscellaneous-extensions/zero_alloc_check/)

## Lend ownership with `borrow_`

Use `@ local` for a consumer that must never retain an input or callback.
Use `borrow_` when a `unique` owner must later be usable uniquely again.
The operand must be `many`. The temporary alias is both `local` and
`aliased`. The direct position determines its scope, which is the body of
a `let`, a function application, or a `match`. Use the narrowest scope that
fits. Keep the owner out of escaping closures and keep ordinary aliased uses
out of the ownership path. An ordinary aliased use can forfeit uniqueness.

```ocaml
type cell = { mutable count : int }

let read (c : cell @ local) = c.count
let finish (c : cell @ unique) = c

let read_then_move (c : cell @ unique) =
  let count = read (borrow_ c) in
  #(count, finish c)

let () =
  let #(count, c) = read_then_move { count = 41 } in
  c.count <- count + 1;
  assert (c.count = 42)
```

For a rejection case, bind `let view = borrow_ c in`, call `finish c` in its
body, and then read `view`. Expect a diagnostic about the active borrow.
Verify that the producer really returns a unique value. For example,
`Bytes.of_string` on `5.4.0-ox9` returns an aliased value even though it
constructs fresh bytes. [Borrowing](https://oxcaml.org/documentation/uniqueness/borrow/)

## Bound scratch with `stack_` and regions

A function body defines a region. Its local allocations must die within
that region. `stack_` requires local allocation, while `@ local` constrains
lifetime and accepts values that already live longer. Mark a field
`@@ global` when a local record needs to expose a longer-lived value.

```ocaml
let[@zero_alloc strict] make_scratch x = exclave_ stack_ (x, x + 1)

let[@zero_alloc strict] sum (pair : (int * int) @ local) =
  let left, right = pair in
  left + right

let run x =
  let pair = make_scratch x in
  sum pair [@nontail]

let () = assert (run 20 = 41)
```

`exclave_` closes the current region before building in the caller's
region. Keep it around the smallest part that returns local data. In
tail calls, the current region may already be closed. Use `[@nontail]`
for a call that must consume current-region scratch before returning.
To probe escape checking, try returning `stack_ (x, x + 1)` directly.
A tail-recursive loop that accumulates local values in one outer region
can still grow the local allocation stack. Measure peak memory on wide
or highly nested inputs. The bundled [locality example](../assets/locality.ml)
also runs with `ocamlopt -o locality locality.ml` in a temporary directory.
[Stack allocation](https://oxcaml.org/documentation/stack-allocation/reference/) · [Pitfalls](https://oxcaml.org/documentation/stack-allocation/pitfalls/)

## Remove wrappers with unboxed layouts

Use `#(x, y)` or `#{ field = x }` for small products on hot paths. Use
`Null | This of …` via `'a or_null` when the payload already has a non-null
value representation. Keep concrete kinds in interfaces that rely on flat
storage. Check the actual compiler spelling for unboxed numeric types. For
example, the agda-oxcide pin uses `int64_u` and accepts `int64x2#`. Watch for
boxing at a generic API, closure, or C ABI boundary. Measure the complete
producer and consumer. [Unboxed types](https://oxcaml.org/documentation/unboxed-types/intro/) · [Or null](https://oxcaml.org/documentation/unboxed-types/or-null/)

Use `let mutable offset = start` with `offset <- next` for a local
loop cursor. Use immutable arrays where workers share indexed snapshots,
and check that their element kinds also cross the required modes.
[Mutable variables](https://oxcaml.org/documentation/miscellaneous-extensions/let-mutable/) · [Immutable arrays](https://oxcaml.org/documentation/miscellaneous-extensions/immutable-arrays/)

## Partition first, use Capsules for shared mutable state

- A `portable` worker can cross domains. Publish immutable inputs, give each
  worker its own mutable state created inside the worker, and join ordered
  results. Use an atomic for a simple shared counter or publication slot.
  Test one and multiple workers, scheduling-independent results, and failure
  handling. A domain identity alone does not establish systhread ownership.
  Include task, synchronization, and spawn/join costs in scaling results.
- When several workers genuinely need one mutable object, the documented
  Capsule library brands the data, key, and mutex with the same type
  parameter. A unique key permits access and can be consumed to create the
  mutex. `Mutex.with_lock` gives the callback a local password. Read or
  modify the data inside that callback and pass out immutable results.
  A capsule lock still serializes access. Keep expensive computation
  outside its critical section.
- Check where the modules come from. `Capsule`, `Portable.Capsule`, and
  the tutorial scheduler are library APIs. The bundled Stdlib of
  agda-oxcide's `5.4.0-ox9` pin rejects `Capsule.create ()` with
  `Unbound module Capsule`. Its worker-owned
  [`Parallel.map_with`](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/parallel/parallel.mli)
  fits that repository's dependency budget.
  [Parallelism tutorial](https://oxcaml.org/documentation/tutorials/intro-to-parallelism-part-1/) · [Capsules](https://oxcaml.org/documentation/parallelism/capsules/)
- Compare lock granularity on a real caller and on cheap tasks that expose
  coordination overhead. In the agda-oxcide trial, a batched Capsule lock
  saved 0.61 ms checking eight roots with shared imports at eight workers,
  and added 18.47 ms to 48 short maps at four workers. Keep disjoint result
  slots and worker-owned state when they already express the ownership.
  The preview used `Capsule.Blocking_sync.Mutex`, deprecated in favor of
  Await. [Scheduler trial](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/.x/bench/history/2026_12_11_capsule_scheduler/README.md) · [Await](https://github.com/janestreet/await)
- For a small independent reduction, the
  [parallel benchmark example](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/performance.md)
  uses portable workers and compares serial and parallel results.

### Share the completed result of expensive work

- Reserve one producer per key when several domains would repeat an
  expensive computation. An `Atomic` registry can hold the reservation and
  publish the completed value. Do the work outside synchronization. Wake
  waiters when the producer fails and keep an incomplete result out of the
  cache. A Capsule is useful when the registry needs compound updates to
  mutable state under one lock.
- Share an immutable snapshot and restore mutable state per worker. Define
  the checkpoint and dependency identity before reusing results. Charge
  cache hits to the caller's existing budgets, bound retained inputs and
  snapshots, and retry fresh if validation, restore, or the resumed check
  fails. Measure shared imports alongside cheap, independent, and
  single-file controls.
- In agda-oxcide, the checkpoint is the checked closure of a leading import
  in a fresh environment. Each consumer resolves the imported paths again,
  checks their bytes, and charges the recorded kernel steps. Its bounded
  `Marshal` image stays in the process and is decoded into a private arena.
  A serial run with a cumulative budget keeps fresh checks.
  At eight jobs and 32 roots with a common import, the trial measured
  41.00 ms with Capsule and 41.07 ms with Atomic. The production Atomic
  version reduced median CLI time from 86.94 ms to 41.69 ms.
  [Registry trial](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/.x/bench/history/2026_12_11_checked_import_sharing/README.md) · [Production design](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/.x/decisions/0216_parallel_checked_imports.md) · [Release benchmarks](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/.x/bench/history/2026_12_11_parallel_checked_imports/README.md)

## Prove SIMD code generation on the target

Keep a scalar oracle. Benchmark the full workload before choosing between
scalar code, word-sized SWAR, and hardware vectors. Load only full vectors
within the validated range and use the scalar tail for partial vectors.
Include short inputs, unaligned starts, NUL, high bytes, early matches,
and misses. Inspect emitted instructions and check the deployment CPU
features before dispatching to a specialized path.

The official guide gives the amd64 SSE/AVX route. The agda-oxcide pin
(`5b5f19c`, `5.4.0-ox9`) also lowers specific ARM64 NEON intrinsics. Compile
this ARM64 probe with `ocamlopt -O3 -S -c neon.ml` and look for an `add` on
two 64-bit vector lanes (`.2D` in the macOS assembly). Link and run a
lane-by-lane comparison before shipping a kernel. The intrinsic symbols
can still require link stubs on this pin, even when the native backend
emits the instruction. Keep builtin declarations behind an owned module.
[SIMD guide](https://oxcaml.org/documentation/simd/intro/) · [Pinned ARM64 compiler tests](https://github.com/oxcaml/oxcaml/blob/5b5f19c242ee617ba50e88a43d89fb45afb744bd/oxcaml/tests/simd/arm64/builtins.ml)

```ocaml
external add : int64x2# -> int64x2# -> int64x2# =
  "caml_vec128_unreachable" "caml_neon_int64x2_add"
  [@@noalloc] [@@builtin]

let[@inline never][@zero_alloc strict] add_lanes x y = add x y
```

## Verify through the entry point

Build baseline and candidate with the same native flags. Check outputs,
diagnostics, and resource bounds first. Measure heap bytes per operation
with `Gc.allocated_bytes ()` and a checked result. Measure wall time, CPU
time, and peak RSS through the actual caller. A smaller OCaml heap delta
can come with a larger local allocation stack or higher peak RSS.

In agda-oxcide, this workflow moved the JSON cursor into the parse region.
The parser passes the cursor explicitly to recursive helpers so it can
return ordinary JSON values and diagnostics. Parsing `null` makes a direct
allocation regression test because the successful result is already an
immediate. The repository also checks representative LSP traffic.
[JSON parser and tests](https://github.com/ubugeeei-prod/agda-oxcide/tree/main/lib/json)
