---
title: "MoonBit Performance Tuning"
---

# MoonBit Performance Tuning

## Choose what to measure

| Question | Method | Included in the result |
| --- | --- | --- |
| Did a function get faster? | `moon bench --release` with one explicit target | Repeated invocations of the benchmark callback and the work it performs |
| How long does a command take? What is its peak RSS? | Build once, then benchmark the artifact with hyperfine | Process and runtime startup, application work, I/O, and exit |
| Which functions account for CPU time or allocations? | Profile a representative workload in its actual host | Samples or allocations observed by that profiler |
| Did compile time change? | Benchmark the build command with a defined cache policy | Moon, compiler, linker, and cache work for that build scenario |

Record `moon version --all`, target, optimization profile, input and workload size, OS and architecture, and the host runtime version. Where relevant, record the native backend override, C compiler, and Wasm post-processing flags. Verify equal outputs before comparing implementations. Change one condition at a time and keep timings from instrumented builds separate. [Moon CLI reference](https://docs.moonbitlang.com/en/stable/toolchain/moon/commands.html) · [Native backend configuration](https://docs.moonbitlang.com/en/stable/language/ffi.html)

## Measure an operation with moon bench

Copy the [performance smoke project](../assets/performance-smoke/moon.mod) directory into a writable workspace. Run the commands below from the copy. The fixture has no external module dependencies. [Benchmark source](../assets/performance-smoke/checksum_test.mbt)

```sh
moon test --target native --release --deny-warn
for target in native js wasm wasm-gc; do
  moon bench --target "$target" --release --no-parallelize --deny-warn
done
```

Put a `test "name" (b : @bench.T)` block in a test file and import `moonbitlang/core/bench` for tests as in the fixture. Use `b.bench(name="case", fn() { b.keep(result) })` with the measured computation inside the callback. Prepare the input outside the callback unless setup is part of the operation. For mutating operations, arrange equivalent state at each invocation and account for any reset cost. Use realistic input sizes and confirm that the compiler has not folded or hoisted the work. `keep` retains the result, but it cannot guarantee that a constant expression is recalculated. [Writing Benchmarks](https://docs.moonbitlang.com/en/stable/language/benchmarks.html)

Read the mean, standard deviation, and range per operation. In `10 × N runs`, `10` is the sample batch count and `N` is the calibrated number of operations per batch. Set `count=` on `b.bench` to change the sample count. To isolate a file, use `--package example/perf --file checksum_test.mbt` with this fixture. Run one target at a time and compare repeated runs if the difference is close to the noise. `--output-json` controls diagnostics and did not produce benchmark JSON on the checked version. For custom exports, `@bench.single_bench` exposes a serializable summary whose schema may change with the toolchain. [Benchmark statistics](https://docs.moonbitlang.com/en/stable/language/benchmarks.html)

## Measure a built command

In the fixture, build each artifact before timing it. Use the paths printed by `moon build` if your project changes the build directory or package name.

```sh
moon build ./cmd --target native --release --deny-warn
moon build ./cmd --target js --release --deny-warn
test "$(./_build/native/release/build/cmd/cmd.exe)" = 1572840000
test "$(node _build/js/release/build/cmd/cmd.js)" = 1572840000
hyperfine --warmup 3 --runs 10 --metrics time_wall_clock:ms,memory_peak_resident:MiB \
  --export-json _build/process-bench.json \
  '_build/native/release/build/cmd/cmd.exe' \
  'node _build/js/release/build/cmd/cmd.js'
```

For Wasm in `moonrun`, build the fixture with `--target wasm` or `--target wasm-gc` and run `moonrun` on the emitted `.wasm` file. For browser or server use, measure the application using its actual host and representative input. For example, measure Wasm instantiation separately from steady-state calls when users experience both. Peak RSS is process memory and includes the host runtime. Use host-specific allocation or retention measurements to explain changes in RSS. [Hyperfine usage and JSON export](https://github.com/sharkdp/hyperfine)

For build measurements, benchmark `moon build` itself. Define whether dependencies, incremental outputs, and the system cache are already warm. For a fresh-output trial, supply an empty dedicated `--target-dir` for each measurement and keep dependency caches stable unless dependency fetching is part of the question. For incremental measurements, apply the same edit against a prepared output tree before each run. Save raw timing exports and compare base and head in the same environment.

## Profile by target

The fixture treats a final `profile` argument as a request for 100 times as many iterations. It prints `157284000000` in this mode. Check the output to verify that the host forwarded the argument and ran the intended workload.

- **Native:** Run `moon run ./cmd --target native --release --profile -- profile` from the fixture. The argument after `--` increases the workload. For a project's existing representative test, use `moon test --target native --release --profile` with package and test filters. Moon uses Time Profiler through `xctrace` on macOS and `perf` on Linux. Follow the report and trace paths printed by Moon. Compare self time with inclusive time to distinguish the hot function from its caller. Lengthen the workload if the profiler collects few samples. [MoonBit profiling release notes](https://www.moonbitlang.com/updates/2026/06/08/moonbit-0-10-0-release)
- **Node.js:** On a built JS artifact, run `node --cpu-prof --cpu-prof-dir=_build _build/js/release/build/cmd/cmd.js profile` and inspect the resulting `.cpuprofile`. Use `--heap-prof --heap-prof-dir=_build` in a separate run for sampled V8 heap allocations. Use the application's normal execution path when its host or bundler changes performance. [Node.js 24 profiler flags](https://nodejs.org/docs/latest-v24.x/api/cli.html#--cpu-prof)
- **Browser Wasm or JS:** Record the relevant call or interaction in Chrome DevTools Performance after preparing input and loading the module. For Wasm function names, build an optimized profiling artifact with `moon build --target wasm-gc --release --no-strip`. If you use `wasm-opt` for that artifact, retain names with `--debuginfo`. [MoonBit's Chrome profiling example](https://www.moonbitlang.com/blog/profile-wasm-from-js)

### Verification

On Apple Silicon macOS with `moonc v1.0.0-rc1+3c0520448`, Node.js 24.22.2 and hyperfine 2.0.0, the fixture passed the correctness test and ran under Native, JS, Wasm, and Wasm GC. All four command artifacts returned `1572840000`. Hyperfine produced a JSON export and Node emitted CPU and heap profiles. The longer native run collected 586 samples and identified `checksum` as the hot function. This measured the fixture on that machine. Linux `perf` and browser recording were checked against the linked documentation.

## View Types Overview

View types are **zero-copy, non-owning, read-only slices**. They don't allocate memory and are ideal for passing sub-sequences without copying data.

| Original Type | View Type | Slice Syntax |
|---------------|-----------|--------------|
| `String` | `StringView` | `s[:]`, `s[start:end]` |
| `Bytes` | `BytesView` | `b[:]`, `b[start:end]` |
| `Array[T]` | `ArrayView[T]` | `a[:]`, `a[start:end]` |
| `FixedArray[T]` | `ArrayView[T]` | `a[:]`, `a[start:end]` |

As of v0.10.14, slice syntax clamps bounds. Use `exact_view` for strict bounds
checking; negative bounds do not represent offsets from the end.

## StringView

### Creating StringView

```moonbit
let s = "hello world"
let view : StringView = s[:]           // Entire string
let hello : StringView = s[0:5]        // "hello"
let world : StringView = s[6:]         // "world"
let partial : StringView = s[:5]       // "hello"
```

### StringView for Function Parameters

```moonbit
///|
/// BAD: Takes ownership, may copy
fn process_string(s : String) -> Unit {
  // ...
}

///|
/// Good: Zero-copy, no allocation
fn process_string_view(s : StringView) -> Unit {
  // ...
}

// Both work - implicit conversion
process_string_view("hello")
process_string_view(some_string[:])
```

### Unicode Safety

Slice syntax clamps invalid bounds, including UTF-16 surrogate boundaries, as
of v0.10.14. `exact_view` retains strict checking and can panic:

```moonbit
fn clamped_slice(s : String, start : Int32, end : Int32) -> StringView {
  s[start:end]
}

// Only when the caller has validated the bounds and surrogate boundaries:
let view = s.exact_view(start=0, end=2)
```

### StringView Methods

```bash
moon ide doc StringView
```

Common operations:
- `view.length()` - Length in code units
- `view.to_owned()` - Allocate an owned String; the old `StringView::to_string` alias warns on the checked compiler
- `view.iter()` - Iterate over characters

## ArrayView

September's `Array` cleanup changes may leave references in unused backing slots
after `pop`, `truncate`, or `clear`. If retaining a large backing buffer keeps
discarded objects alive, measure retention against the selected core implementation.
The September article mentions `fill_unused`, but it is absent from the checked
v0.10.20 interfaces; do not generate that call without finding a matching API.
Logical length alone does not establish the lifetime of backing-slot references.

### Creating ArrayView

```moonbit
let arr = [1, 2, 3, 4, 5]
let view : ArrayView[Int32] = arr[:]      // Entire array
let first3 : ArrayView[Int32] = arr[0:3]  // [1, 2, 3]
let last2 : ArrayView[Int32] = arr[3:]    // [4, 5]
```

### ArrayView for Function Parameters

```moonbit
///|
/// BAD: Takes ownership
fn sum_array(arr : Array[Int32]) -> Int32 {
  arr.fold(init=0, fn(a, b) { a + b })
}

///|
/// Good: Zero-copy, accepts slices
fn sum_view(arr : ArrayView[Int32]) -> Int32 {
  arr.fold(init=0, fn(a, b) { a + b })
}

// Both work
sum_view([1, 2, 3])        // Array literal
sum_view(arr[:])           // Full array
sum_view(arr[1:4])         // Slice
```

### Pattern Matching with Views

```moonbit
fn process(view : ArrayView[Int32]) -> Unit {
  match view {
    [] => println("empty")
    [x] => println("single: \{x}")
    [first, ..rest] => {
      println("first: \{first}")
      process(rest)  // rest is ArrayView
    }
  }
}
```

### ArrayView Methods

```bash
moon ide doc ArrayView
```

Common operations:
- `view.length()` - Number of elements
- `view[i]` - Index access
- `view.iter()` - Iterator
- `view.to_array()` - Convert to owned Array

## BytesView

### Creating BytesView

```moonbit
let bytes : Bytes = b"hello"
let view : BytesView = bytes[:]
let first2 : BytesView = bytes[0:2]
```

### BytesView for Binary Data

```moonbit
///|
/// Good: Zero-copy binary parsing
fn parse_header(data : BytesView) -> Header raise ParseError {
  guard data.length() >= 4 else { raise ParseError::TooShort }
  let magic = data[0:2]
  let version = data[2:4]
  // ...
}
```

## Performance Patterns

### Avoid Unnecessary Allocations

```moonbit
///|
/// BAD: Creates intermediate strings
fn join_with_separator(parts : Array[String], sep : String) -> String {
  let mut result = ""
  for i, part in parts {
    if i > 0 { result = result + sep }
    result = result + part  // Allocates each time!
  }
  result
}

///|
/// Good: Use StringBuilder
fn join_with_separator(parts : Array[String], sep : String) -> String {
  let sb = StringBuilder::new()
  for i, part in parts {
    if i > 0 { sb.write_string(sep) }
    sb.write_string(part)
  }
  sb.to_string()
}
```

### Use Views in Recursive Functions

```moonbit
///|
/// Good: No copying in recursion
fn binary_search(arr : ArrayView[Int32], target : Int32) -> Int32? {
  guard arr.length() > 0 else { None }
  let mid = arr.length() / 2
  if arr[mid] == target {
    Some(mid)
  } else if arr[mid] > target {
    binary_search(arr[:mid], target)
  } else {
    binary_search(arr[mid + 1:], target).map(fn(i) { i + mid + 1 })
  }
}
```

## Converting Back to Owned Types

When you need ownership:

```moonbit
let string_view : StringView = "hello"[:]
let owned_string : String = string_view.to_owned()

let array_view : ArrayView[Int32] = [1, 2, 3][:]
let owned_array : Array[Int32] = array_view.to_array()

let bytes_view : BytesView = b"data"[:]
let owned_bytes : Bytes = bytes_view.to_bytes()
```
