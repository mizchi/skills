# OxCaml compiler checks and module composition

These examples use the agda-oxcide pin `5.4.0-ox9` (`5b5f19c`). Run them
with the intended switch in a temporary directory. For tracing, check
the compiler target and build configuration as well as the version.

## Check a caller's allocation contract

Use `-opaque` to check a separate caller without relying on the
implementation's Flambda summaries. For a real example, copy
`source.ml` and `source.mli` from agda-oxcide's `lib/text_source/` and
compile this `compare_prefix.ml` with them.
[Source interface](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/text_source/source.mli)

```ocaml
let[@zero_alloc strict] same_prefix left right length =
  Source.equal_slice left ~start:0 right ~other_start:0 ~length

let () =
  let left = Source.of_string "prefix:A" in
  let right = Source.of_string "prefix:B" in
  assert (same_prefix left right 7 && not (same_prefix left right 8));
  assert (not (same_prefix left right 9))
```

```sh
ocamlopt -opaque -g -O3 -zero-alloc-check all \
  -o compare_prefix source.mli source.ml compare_prefix.ml
./compare_prefix
```

Remove only `[@@zero_alloc strict]` from the copied interface's
`equal_slice` and rebuild. The implementation still passes its own
check. The client fails because its opaque callee may allocate. Publish
the promise at the intended arity and keep qualified direct calls for
clients that rely on it. A partial application can allocate.

| Situation | What to check |
| --- | --- |
| An error builds a record or a message | With `-g`, a relaxed check can accept allocation on a path ending in an escaping `raise` with a backtrace. `strict`, `raise_notrace`, omitting `-g`, or catching that exception inside another checked function can expose the allocation. |
| An annotation uses `opt` | Compile with the intended optimization level and `-zero-alloc-check all`. The `default` setting skips `opt`; `none` skips attribute checks. |
| The error reports an indirect call | Check the full application, interface and optimization flags before changing the algorithm. Try `-zero-alloc-checker-details-extra` to see more detail. |
| A call crosses into C | Treat `[@@noalloc]` as a trusted runtime and calling-convention promise. Inspect the C code independently and keep `assume` out of measured contracts. |

Measure heap bytes separately with a checked result. For a JSON string,
scan and validate first, then allocate the exact output outside the checked
scan. In the project, `plain_end` is strict and `string_span` is relaxed so
it can raise an offset-bearing diagnostic.
[Zero_alloc checker](https://oxcaml.org/documentation/miscellaneous-extensions/zero_alloc_check/) · [JSON scan](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/lib/json/json.ml)

## Check tracing support before instrumenting

Run `ocamlopt -config-var probes` and verify that your tracer supports the
target independently. The pinned macOS arm64 compiler reports `false` and
rejects `-probes`. The pin's configure logic enables compiler support on
Linux amd64 and arm64. The linked `ocaml-probes` tool documents Linux
amd64 support, so compiler support and tracer support can differ.
[Tracing probes](https://oxcaml.org/documentation/miscellaneous-extensions/probes/) · [Pinned compiler configuration](https://raw.githubusercontent.com/oxcaml/oxcaml/5b5f19c242ee617ba50e88a43d89fb45afb744bd/configure.ac) · [Tracer requirements](https://github.com/janestreet/ocaml-probes#requirements)

```ocaml
let sample_count = Atomic.make 0

let consume width =
  [%probe "scan_chunk" (if width > 0 then Atomic.incr sample_count)];
  width

let () =
  assert (consume 8 = 8);
  let enabled = [%probe_is_enabled "scan_chunk"] in
  assert (Atomic.get sample_count = if enabled then 1 else 0)
```

Compile as `ocamlopt -O3 -no-probes -o trace_scan trace_scan.ml` and run it
to verify the disabled case. This passed on macOS. For a supported
native compiler and tracer, build with `-probes` and exercise both states.
An enabled probe executes its handler at the site. Use a stable event name
and a small payload. Put optional payload construction inside the handler,
keep counters separate from program state, and preserve the application's
I/O boundary. The compiler can account for a probe handler in a
`zero_alloc` check. Check the tracing-enabled build if that contract matters.
Compare disabled probes with a build that omits them when runtime overhead
matters, since captured values can change generated code.

## Derive operations from the enclosing module

`include functor F` applies `F` to the definitions already available in the
enclosing module. Use it when the module itself supplies the functor input.
An application to a separate module such as `Map.MakePortable (String)`
can stay explicit. This byte range preserves its abstract `t` and derives
`width` from two preceding accessors.
[Include functor](https://oxcaml.org/documentation/miscellaneous-extensions/include-functor/)

```ocaml
module Width (Range : sig
  type t
  val first : t -> int
  val past : t -> int
end) = struct
  let width range = Range.past range - Range.first range
end

module Byte_range : sig
  type t
  val first : t -> int
  val past : t -> int
  val make : first:int -> past:int -> t
  include functor module type of Width
end = struct
  type t = { first : int; past : int }
  let first t = t.first
  let past t = t.past
  let make ~first ~past =
    if first < 0 || past < first then invalid_arg "Byte_range.make";
    { first; past }
  include functor Width
end

let () =
  assert (Byte_range.width (Byte_range.make ~first:4 ~past:9) = 5);
  assert (Byte_range.width (Byte_range.make ~first:4 ~past:4) = 0)
```

Build and run with `ocamlopt -o byte_range byte_range.ml`. Move the
implementation of `past` below the include and check for a missing input
value. The pin accepts a signature-to-signature functor and one with a
trailing unit argument. Check type sharing, initialization effects, and
both the structure and its signature. The syntax failed on stock OCaml
5.5.2 in the same environment. For a shared codebase, use an explicit
functor application and expose the derived value in the signature.

## Pass one handler to requests with different result types

Quantify the callback argument where the callee needs to invoke it at
more than one type. This works with a GADT request whose result type is
determined by its constructor. agda-oxcide uses a rank-2 record field
with the same quantification for its long-lived I/O capability.
An explicit parameter can be passed directly for a one-off call.
[Polymorphic parameters](https://oxcaml.org/documentation/miscellaneous-extensions/polymorphic-parameters/) · [CLI I/O capability](https://github.com/ubugeeei-prod/agda-oxcide/blob/main/agda-oxcide/bin/cli_io.mli)

```ocaml
type _ request = Name : string request | Limit : int request

let summarize (read : 'a. 'a request -> 'a) =
  (read Name, read Limit)

let read : type a. a request -> a = function
  | Name -> "input.agda"
  | Limit -> 4096

let () = assert (summarize read = ("input.agda", 4096))
```

Removing the annotation on `summarize`'s parameter makes the first call
fix the inferred argument type to `string request`. The second call then
fails. Keep the annotation visible at higher-order boundaries too. An
ordinary polymorphic `apply` cannot abstract over the rank-2 argument.

## Preserve equality when exposing a narrower module view

`S with M` strengthens `S` using types rooted at `M`. It can expose
a smaller interface while keeping its abstract types compatible with
the original module. Use it when that identity is part of the contract.
For interoperable source, spell out the needed `with type` equalities.
[Module strengthening](https://oxcaml.org/documentation/miscellaneous-extensions/module-strengthening/)

```ocaml
module type Source = sig
  type t
  val bytes : t -> string
end

module Owned : sig
  include Source
  val of_string : string -> t
end = struct
  type t = string
  let bytes t = t
  let of_string t = t
end

module View : Source with Owned = Owned

let () = assert (View.bytes (Owned.of_string "source") = "source")
```

Changing the view's signature to bare `Source` hides the equality and
rejects the call. The syntax establishes type identity. Any build-time
performance claim needs a separate build measurement.

## Attach diagnostics to the constraint that rejects the value

`[@error_message]` augments a failing type or kind constraint. Put it
at the constraint the compiler checks, such as the edge of generated
code. Check the failing program and expected text together. This example
must fail with `Use a boxed request payload`.
[Custom error messages](https://oxcaml.org/documentation/miscellaneous-extensions/custom-error-messages/)

```ocaml
let payload = #(1, 2)
let expected =
  Some (payload : ((_ : value)[@error_message "Use a boxed request payload"]))
```

On the pin, calling a function whose internal constraint carries
the attribute still fails for an incompatible argument, but the
same custom message need not appear at the call site. Keep the
underlying type or kind diagnostic testable. Use typed error values for
expected input failures at runtime.

## Check whether an example requires a preprocessor

The template guide's `let%template` examples require `ppx_template`.
The project's pinned compiler alone rejects the extension. Follow the
workspace dependency policy. A concrete signature or implementation
can be enough when a hot path uses one layout or mode.
[Templates](https://oxcaml.org/documentation/templates/intro/)
