let sum_pair (pair @ local) =
  let left, right = pair in
  left + right

let sum_with_offset left offset =
  let pair = stack_ (left, offset) in
  sum_pair pair [@nontail]

let () = Printf.printf "%d\n" (sum_with_offset 20 22)
