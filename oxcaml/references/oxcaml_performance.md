# Measured optimization practices for OxCaml

The examples below were checked on OxCaml `5.4.0-ox9` (`5b5f19c`),
macOS arm64, Apple M5. The linked articles used other toolchains and
workloads. Recheck their assumptions on the compiler and Stdlib you ship.

## Compare equivalent work

1. Profile the actual entry point first. Fix obvious extra work, such as
   repeated lookup or copying, in the baseline before attributing a gain to
   an OxCaml feature. Mark Elvers's codec case study did this before changing
   its arithmetic representation. [MP3 optimization](https://www.tunbury.org/2026/02/11/ocaml-mp3/)
2. Compare the same ownership, validation, and error behavior. An input
   range can support transient reads without copying. An owned tree still
   pays for retained structure and text. If a borrowed result aliases
   scratch, express its lifetime and invalidate it before reuse. Measure the
   owned and borrowed APIs against their own baselines, with fresh and
   prewarmed storage reported separately. [HTTPz](https://anil.recoil.org/notes/oxcaml-httpz) · [JSON parser case study](https://pianykh.com/blog/posts/2026-08-24-ocaml-workshop-json-parsing.html)
3. Check output first, then record heap bytes, instructions or generated
   code, CPU and wall time, and peak RSS when relevant. Rerun the entry
   point and account for work around the kernel. Removing heap traffic
   can reduce GC pressure for surrounding work even when the isolated
   kernel stays flat. [Modal memory management, §7.1](https://doi.org/10.1145/3674642)

The agda-oxcide range benchmark illustrates the first two steps.
Comparing a 32-byte borrowed range against a string took 4.43 ns/operation
and no per-operation heap allocation. Copying that range before the same
comparison took 8.81 ns/operation and allocated 64 B per operation.
The checksum matched. Use the borrowed comparison when only equality
is needed. Materialize at the boundary that needs an owned string.
[Source implementation](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/text_source/source.ml)

## Compare allocation placement with scalar replacement

Copy [span_bench.ml](../assets/span_bench.ml) into a scratch directory.
The four variants consume the same two fields and check the same
checksum. They deliberately keep a call boundary in the heap, local, and
unboxed-product constructors to make their representations observable.

```sh
ocamlopt -g -O3 -zero-alloc-check all -S -o span_bench span_bench.ml
./span_bench heap 4096
./span_bench local 4096
./span_bench product 4096
./span_bench inline 4096
hyperfine -N --warmup 5 --runs 25 \
  './span_bench heap 32768' './span_bench local 32768' \
  './span_bench product 32768' './span_bench inline 32768'
```

| Variant | Heap bytes per step (fixed measurement overhead omitted) | Wall time for 8,388,608 steps | What survives in native code |
| --- | ---: | ---: | --- |
| Boxed record | 24 | 15.85 ms | Call, heap allocation, field loads |
| Local record | 0 | 17.68 ms | Call, local allocation, field loads, and region bookkeeping |
| Unboxed product | 0 | 13.21 ms | Call returning two components |
| Inlined record consumer | 0 | 8.98 ms | Arithmetic on the components |

In the last variant Flambda removes the temporary record after inlining.
Inspect `inline_step` to see the optimized consumer. The separate
`inline_span` definition still has an allocating body. Compile with `-dcmm` to inspect
`alloc` versus `alloc_local`, calls, and region operations, or use `-S`
to check machine instructions. The numbers describe a deliberately small
kernel. Use `[@inline always]` only when the surviving call or aggregate
is confirmed to matter. Excess inlining can increase code size.
If a recursive helper captures scan state, try passing the state explicitly
and check that the intended tail calls still compile.
[HTTPz span example](https://anil.recoil.org/notes/oxcaml-httpz) · [JSON parser inlining results](https://pianykh.com/blog/posts/2026-08-24-ocaml-workshop-json-parsing.html)

## Test reused storage with the installed library

Compare setup, warmed use, and growth independently. Keep bounds and the
active length explicit. If a retained backing array stores pointers,
clear dead references as needed and test a smaller request after a large
one. Resetting a length alone allows stale references to retain data.

One earlier parser report found per-element allocation on its
`Dynarray` build even when capacity was retained. In the pin used here,
[buffer_reuse.ml](../assets/buffer_reuse.ml) verified the elements and
capacity through 256 refills of 1,024 integers. Both the warmed
`Dynarray` and the preallocated array showed 80 bytes total, the
measurement overhead. The pinned Stdlib stores live values directly
alongside a sentinel for vacant slots. Growing the buffer or constructing
allocating payloads is outside this measurement.
[Earlier parser report](https://pianykh.com/blog/posts/2026-08-24-ocaml-workshop-json-parsing.html) · [Pinned Dynarray source](https://raw.githubusercontent.com/oxcaml/oxcaml/5b5f19c242ee617ba50e88a43d89fb45afb744bd/stdlib/dynarray.ml)

```sh
ocamlopt -g -O3 -zero-alloc-check all -o buffer_reuse buffer_reuse.ml
./buffer_reuse
```

## Check the hot-path seam and the scan distribution

Use allocation diagnostics to find accidental allocation. Verify the
smallest useful kernel with `[@zero_alloc]` and a runtime allocation
test. Intentionally allocating in an otherwise checked span consumer
fails the compiler check. A separate check on a wrapper for channel
`input` failed at `caml_ml_input` even with a caller-supplied buffer.
Keep I/O at the executable boundary and give the checked kernel bytes
or a range. The cited CSV article's exploratory `assume` bypasses the
check on `input`. Keep that bypass out of verified contracts.
[CSV optimization article](https://theconsensus.dev/p/2026/06/27/the-feature-in-oxcaml-more-languages-should-steal.html) · [Flex Model startup/hot-path split](https://blog.janestreet.com/flex-model-an-event-driven-feature-engineering-system/)

For a scan, test early matches, late matches, misses, unaligned starts,
and a short tail. Inspect the emitted instructions before describing a
primitive as hardware SIMD. In the same 1 KiB input workload, the
project's seven-byte SWAR loop took 5.90 ns versus 2.51 ns for a scalar
early match. Late and missing matches took about 391 ns versus 471 ns.
Both versions verified identical results and allocated no heap per
operation beyond measurement overhead. Choose a scan path against the
application's actual distribution.
[SWAR case study](https://discuss.ocaml.org/t/learnings-from-benchmarking-oxcaml-flavoured-swar-memchr/18411) · [Local measurements and raw samples](https://github.com/ubugeeei-prod/agda-oxcide/tree/main/.x/bench/history/2026_12_11_oxcaml_article_checks)
