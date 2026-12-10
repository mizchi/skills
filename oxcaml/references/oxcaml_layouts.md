# OxCaml data layouts and iteration

These examples ran with the agda-oxcide pin `5.4.0-ox9` (`5b5f19c`) on
64-bit macOS. Use separate native builds with the intended optimization
flags when comparing layouts or compiler-generated loops.

## Check the storage representation of small numbers

`int8` and `int16` are tagged immediates. An ordinary array of either type
uses a word per element. Arrays of `int8#` and `int16#` pack elements.
Standalone fields and arguments have their own representation and calling
convention. Small signed values can require sign extension, so measure the
actual consumer before changing arithmetic or an FFI boundary.
[Small numbers](https://oxcaml.org/documentation/miscellaneous-extensions/small-numbers/)

The default `Array.make` on the pin rejects an `int8#` initializer on
layout grounds. This probe uses concrete compiler primitives and the
bundled `Stdlib_stable.Int8_u`, with no opam library dependency. Write
the example as `small_numbers.ml` and run
`ocamlopt -g -O3 -I +stdlib_stable stdlib_stable.cmxa -o small_numbers small_numbers.ml`.

```ocaml
external make_packed : int -> int8# -> int8# array = "%makearray_dynamic"
external get_packed : int8# array -> int -> int8# = "%array_safe_get"

let allocated run =
  let before = Gc.allocated_bytes () in
  let result = run () in
  let bytes = Gc.allocated_bytes () -. before in
  result, bytes

let () =
  let count = Sys.opaque_identity 4096 in
  let tagged, tagged_bytes = allocated (fun () -> Array.make count (-1s)) in
  let packed, packed_bytes =
    allocated (fun () -> make_packed count (Stdlib_stable.Int8_u.of_int (-1)))
  in
  let bytes, bytes_bytes = allocated (fun () -> Bytes.make count '\255') in
  let last = get_packed packed (count - 1) in
  assert (tagged.(count - 1) = -1s && Stdlib_stable.Int8_u.to_int last = -1);
  assert
    (Stdlib_stable.Int8_u.unsigned_to_int last
    = Char.code (Bytes.get bytes (count - 1)));
  Printf.printf "%.0f %.0f %.0f\n" tagged_bytes packed_bytes bytes_bytes
```

The observed heap deltas were 32,856 B for the tagged array, 4,184 B
for the packed array, and 4,192 B for `Bytes`, including fixed measurement
overhead. Prefer `Bytes` for byte-oriented storage where it fits the
access pattern. Keep compiler primitives private when signed narrow
elements or a different flat layout justify them.
[Real packed cursor](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/agda-oxcide/syntax/parse/cursor.ml)

## Preserve a useful kind at the interface

Keep a known layout visible in an abstract signature when callers need to
embed that value in another type. A kind can also preserve mode-crossing
information, such as `Source.t : immutable_data` for sharing snapshots.
[Kinds](https://oxcaml.org/documentation/kinds/intro/) · [Source interface](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/text_source/source.mli)

Copy the project's `lib/text_inline/inline.ml` and `inline.mli` next
to this `layout_client.ml`. Compile with
`ocamlopt -opaque -g -O3 -zero-alloc-check all -o layout_client inline.mli inline.ml layout_client.ml`.
The entry embeds the abstract two-field `Inline.t` into a record. Replacing
the kind in `inline.mli` with bare `type t` rejects the implementation's
product layout.
[Inline interface](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/text_inline/inline.mli)

```ocaml
type entry = { name : Inline.t }

let[@zero_alloc strict] starts_with_byte (entry : entry) byte =
  Inline.length entry.name > 0 && Inline.get entry.name 0 = byte

let () =
  let entry = { name = Inline.of_string "Nat" } in
  assert (starts_with_byte entry 'N' && not (starts_with_byte entry 'a'))
```

## Name fields without boxing and pass typed field indices

Combine labels with the `#(…)` representation when same-type result
components can be confused. Name the components in the constructor
and the pattern. A plain labeled tuple has the regular tuple layout.
Partial or reordered patterns need usable expected type information.
For the unboxed example, the full labeled pattern works on the pin.
[Labeled tuples](https://oxcaml.org/documentation/miscellaneous-extensions/labeled-tuples/) · [Unboxed layouts](https://oxcaml.org/documentation/unboxed-types/intro/)

```ocaml
type step = #(offset:int * width:int)

let[@zero_alloc strict] step ~offset ~width : step = #(~offset, ~width)

let[@zero_alloc strict] width (result : step) =
  let #(~offset:_, ~width) = result in
  width

let () = assert (width (step ~offset:12 ~width:3) = 3)
```

A block index carries the containing type and the selected field type.
Use one if a helper needs a field selector as data. For a fixed projection,
`token.extent.#stop` is simpler. The index in this example selects a field
nested within an unboxed product without creating a closure. Compile
`block_index.ml` with `-I +stdlib_stable stdlib_stable.cmxa`. Array index
constructors named `unsafe_create_…` require a valid bound for every use
with the chosen array.
[Block indices](https://oxcaml.org/documentation/unboxed-types/block-indices/)

```ocaml
type extent = { start : int; stop : int }
type token = { extent : extent#; kind : int }

let[@zero_alloc strict] stop token =
  Stdlib_stable.Idx_imm.get token (.extent.#stop)

let () =
  let token = { extent = #{ start = 4; stop = 8 }; kind = 2 } in
  assert (stop token = 8)
```

## Bound table construction and publish indexed snapshots

Use `-extension-universe beta` for this comprehension on the pin. One
`for … and …` clause without a filter gives the compiler the output size
before filling. Nested `for` clauses can grow an array and trim it.
`and` evaluates each iterator source once from left to right, while a
nested iterator evaluates again for each enclosing element. Check that
the transformation preserves evaluations and that counts fit the input
budget.
[Comprehensions](https://oxcaml.org/documentation/comprehensions/intro/) · [Evaluation order and allocation](https://oxcaml.org/documentation/comprehensions/details/)

```ocaml
let[@inline never] fixed n =
  [| (row * n) + col for row = 0 to n - 1 and col = 0 to n - 1 |]

let[@inline never] nested n =
  [| (row * n) + col for row = 0 to n - 1 for col = 0 to n - 1 |]

let allocated build n =
  let before = Gc.allocated_bytes () in
  let result = build n in
  let bytes = Gc.allocated_bytes () -. before in
  result, bytes

let () =
  let n = Sys.opaque_identity 64 in
  let expected, init_bytes = allocated (fun n -> Array.init (n * n) Fun.id) n in
  let fixed, fixed_bytes = allocated fixed n in
  let nested, nested_bytes = allocated nested n in
  assert (fixed = expected && nested = expected && fixed_bytes < nested_bytes);
  Printf.printf "%.0f %.0f %.0f\n" init_bytes fixed_bytes nested_bytes
```

Compiling this example with `-g -O3` yielded 32,856 B for `Array.init` and
the fixed-size comprehension, and 98,408 B for the nested form. Use plain
`Array.init` for a simple known-size initialization. Treat these counts as
construction costs for this example.

`iarray` makes element slots immutable. Its element type still determines
which values are safe to share. The project uses `Iarray.of_list` for worker
input and immutable arrays of atomics for ordered publication. The immutable
slot and the mutable atomic cell serve different purposes. A local
`let mutable` counter works inside an imperative loop and may not be
captured by a closure.
[Immutable arrays](https://oxcaml.org/documentation/miscellaneous-extensions/immutable-arrays/) · [Mutable variables](https://oxcaml.org/documentation/miscellaneous-extensions/let-mutable/) · [Parallel worker](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/parallel/parallel.ml)
