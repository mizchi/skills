let width = 1024
let rounds = 256

let[@inline never] fill_dynamic buffer seed =
  Dynarray.clear buffer;
  for i = 0 to width - 1 do
    Dynarray.add_last buffer (seed + i)
  done;
  Dynarray.get buffer (width - 1)

let[@inline never] [@zero_alloc strict] fill_flat buffer seed =
  for i = 0 to width - 1 do
    buffer.(i) <- seed + i
  done;
  buffer.(width - 1)

let sample fill =
  let before = Gc.allocated_bytes () in
  let mutable checksum = 0 in
  for seed = 0 to rounds - 1 do
    checksum <- checksum + fill seed
  done;
  let bytes = Gc.allocated_bytes () -. before in
  assert (checksum = (rounds * (width - 1)) + ((rounds * (rounds - 1)) / 2));
  bytes

let () =
  let dynamic = Dynarray.create () in
  Dynarray.ensure_capacity dynamic width;
  let flat = Array.make width 0 in
  ignore (fill_dynamic dynamic 0);
  ignore (fill_flat flat 0);
  let capacity = Dynarray.capacity dynamic in
  let dynamic_bytes = sample (fill_dynamic dynamic) in
  let flat_bytes = sample (fill_flat flat) in
  assert (Dynarray.capacity dynamic = capacity && Dynarray.length dynamic = width);
  for i = 0 to width - 1 do
    assert (Dynarray.get dynamic i = flat.(i) && flat.(i) = rounds - 1 + i)
  done;
  Printf.printf "%d %.0f %.0f\n" capacity dynamic_bytes flat_bytes
