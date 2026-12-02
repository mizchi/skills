///|
test "checksum result" {
  inspect(@perf.checksum([1, 2, 3]), content="6")
}

///|
test "checksum throughput" (b : @bench.T) {
  let values = Array::makei(4096, i => i % 17)
  b.bench(name="checksum", fn() { b.keep(@perf.checksum(values)) })
}
