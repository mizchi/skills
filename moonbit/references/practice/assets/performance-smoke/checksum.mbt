///|
pub fn checksum(values : Array[Int32]) -> Int32 {
  let mut sum = 0
  for value in values {
    sum += value
  }
  sum
}
