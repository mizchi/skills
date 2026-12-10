type span = { first : int; past : int }
type span_product = #{ first : int; past : int }

let[@inline never] heap_span first width : span =
  { first; past = first + width }

let[@inline never] [@zero_alloc strict] local_span first width : span @ local =
  exclave_ stack_ { first; past = first + width }

let[@inline never] [@zero_alloc strict] product_span first width : span_product =
  #{ first; past = first + width }

let[@inline always] inline_span first width : span =
  { first; past = first + width }

let[@inline never] heap_step first width =
  let span = heap_span first width in
  (3 * span.first) + span.past

let[@inline never] [@zero_alloc strict] local_step first width =
  let span = local_span first width in
  (3 * span.first) + span.past

let[@inline never] [@zero_alloc strict] product_step first width =
  let span = product_span first width in
  (3 * span.#first) + span.#past

let[@inline never] [@zero_alloc strict] inline_step first width =
  let span = (inline_span [@inlined always]) first width in
  (3 * span.first) + span.past

let run step iterations =
  let mutable checksum = 0 in
  for index = 0 to iterations - 1 do
    let first = index land 255 in
    let width = 8 + (index land 7) in
    checksum <- checksum + step first width
  done;
  checksum

let () =
  if Array.length Sys.argv <> 3 then
    invalid_arg "usage: span_bench (heap|local|product|inline) BATCHES";
  let step =
    match Sys.argv.(1) with
    | "heap" -> heap_step
    | "local" -> local_step
    | "product" -> product_step
    | "inline" -> inline_step
    | _ -> invalid_arg "unknown span representation"
  in
  let batches = int_of_string Sys.argv.(2) in
  let checksum_per_batch = 133_504 in
  if batches <= 0 || batches > max_int / checksum_per_batch then
    invalid_arg "batches out of range";
  let iterations = batches * 256 in
  ignore (run step 256);
  Gc.full_major ();
  let before = Gc.allocated_bytes () in
  let checksum = run step iterations in
  let allocated = Gc.allocated_bytes () -. before in
  if checksum <> batches * checksum_per_batch then failwith "span checksum";
  Printf.printf "%d %.0f\n" checksum allocated
