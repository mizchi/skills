# Toolchain and checks

Use the project's existing opam switch or lockfile. Keep the compiler,
Dune, formatter, and PPX packages in the same switch so build and test
commands use the intended versions.

In a project with a local switch, the underlying checks are:

```sh
opam list --switch=. --installed --columns=name,version
opam exec --switch=. -- ocamlopt -config
opam exec --switch=. -- dune build --profile dev @all
opam exec --switch=. -- dune runtest
opam exec --switch=. -- dune build @fmt
```

- Prefer the affected target while iterating. Run the project's full gate before finishing. Dune's `@lint` runs separately configured linters.
- Use `dune fmt` to apply formatting edits and `dune build @fmt` to verify them. Inspect Cram diffs before promoting the specific changed `.t` files.
- Use Dune's `@doc` for published API documentation and `@doc-private` when reviewing internal interfaces.

## Build reuse and coverage

Use a stable profile and build directory for incremental work. To isolate optional Wasm or server build outputs, create the parent directory first and pass an absolute `--build-dir` to Dune. Use `-j` to limit peak resource usage. For a cache experiment, hold the build path and inputs fixed, enable `--cache=enabled`, and compare executed commands between the cold and restored builds with `dune trace commands --trace-file <trace>`. Compare elapsed time separately from whether compilation was avoided. Cache data may need `--cache-storage-mode=copy` across filesystems.

Add `(instrumentation (backend bisect_ppx))` to the libraries under measurement and collect fresh coverage data from `dune runtest --instrument-with bisect_ppx --force`. Use an ordinary build for timing. Inspect uncovered branches alongside Cram and integration checks. [Build and coverage reproduction](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/build-and-coverage.md)
