namespace Minimal

def total : List Nat → Nat
  | [] => 0
  | n :: ns => n + total ns

theorem total_append (xs ys : List Nat) : total (xs ++ ys) = total xs + total ys := by
  induction xs with
  | nil => exact (Nat.zero_add (total ys)).symm
  | cons x xs ih =>
    change x + total (xs ++ ys) = (x + total xs) + total ys
    rw [ih, Nat.add_assoc]

#guard total [20, 22] == 42

/-- info: 'Minimal.total_append' does not depend on any axioms -/
#guard_msgs in
#print axioms total_append

end Minimal
