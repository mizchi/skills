# CLI, HTTP, storage, and Wasm

Parse transport input into a draft type. Construct an abstract validated domain type at the validation boundary, then pass that value to the workflow. Keep transport-specific output and failure mapping in the CLI or HTTP handler. The playground shares a `Result.bind` validation/pricing pipeline across native CLI, Node.js Wasm, and Eio HTTP. Its amounts use `int64` cents and explicitly check arithmetic overflow. [Domain interface](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/lib/domain/order.mli)

| Boundary | What to check |
| --- | --- |
| CLI | Set stdout, stderr, and exit status contracts. Use Cram for actual process output and status. Cmdliner suits grouped commands but its default usage errors have different codes from the playground's existing CLI. Map errors explicitly when preserving compatibility. |
| Eio HTTP | Put connection or request resources under the appropriate `Switch`. Scope timeouts around the I/O they govern, propagate cancellation, and test shutdown and timeout behavior on a loopback socket. Use mocks for deterministic clock behavior. |
| SQLite | Check `pkg-config --modversion sqlite3` before installing the OCaml binding. Bind values as parameters. Exercise persistence across two processes using a fresh file, including the missing-key result. |
| OpenAPI | Lint the document and exercise it against a test server on an ephemeral loopback port. Check status, media type, and schema. Keep integration cases for exact `int64` boundaries and multiplication overflow. |

In the pinned playground, a successful quote totals `850 cents`; an invalid quantity prints to stderr and exits with status `2`. Reproduce with the following commands from its root after `just setup`:

```sh
just run quote 2 125 3 200
just snapshot
just pbt --seed 42
```

Use `just setup-server` and `just test-server` for Eio and Cohttp_eio; the tested packages are `eio_main.1.7` and `cohttp-eio.6.3.0`. Use `just setup-sqlite` and `just test-sqlite` for the native SQLite sample. The OpenAPI checks use Redocly CLI and Schemathesis through `just lint-openapi` and `just test-openapi`. A separate `just mutation` runs an unchanged QCheck baseline and then rebuilds one source mutation at a time with the same seed. A compile failure is an invalid experiment, and a surviving mutant fails the check. [CLI design](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/cli.md) · [Eio](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/server.md) · [API and mutation testing](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/api-testing.md)

## Wasm_of_ocaml

Use a compiler-compatible bytecode toolchain. The playground uses `wasm_of_ocaml-compiler.6.4.1+ox`, Binaryen (`wasm-opt`), and Node.js 24. Confirm the Binaryen version found on PATH. Build the `.bc.wasm.js` target under the `wasm` profile and deploy the generated loader alongside its `.bc.wasm.assets/` directory. Give the Wasm build its own Dune build directory. Keep native-only dependencies such as SQLite and Eio outside the Wasm dependency graph.

```sh
just setup-wasm
just run-wasm
just run-wasm quote 2 125 3 200
```

The first run prints `42`. Compare the second run with the native quote, then check equivalent error status and stderr. Measure performance on the target JavaScript engine, since native allocation checks refer to the native code path. [Wasm build and artifacts](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/wasm.md)
