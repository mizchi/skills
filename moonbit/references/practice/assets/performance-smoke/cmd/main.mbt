///|
fn main {
  let rounds = match @env.args() {
    [.., "profile"] => 300_000
    _ => 3_000
  }
  let values = Array::makei(65_536, i => i % 17)
  let mut total = 0L
  for _ in 0..<rounds {
    total += @perf.checksum(values).to_int64()
  }
  println(total)
}
