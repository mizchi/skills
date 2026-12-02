# Toolchain and checks

Use stock OCaml for projects that do not require OxCaml extensions. For OxCaml, keep its compiler and compatible Dune, formatter, and PPX packages in the same opam switch. The playground pins OxCaml `5.4.0-ox9`, Dune `3.22.2+ox`, OCamlFormat `0.29.0+ox`, and `qcheck-core` `0.91`. These are the versions of the examples below. Use the target project's pins when adapting them. [Playground recipes](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/justfile)

For a fresh checkout of that playground, run its `just setup` recipe to create a local switch and `just check` to build, test, and check formatting. On Apple Silicon, the source compiler build temporarily used about 15 GiB in `_opam/`. Reuse an existing compatible switch for a small experiment. [Playground setup](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/README.md#セットアップ)

In a project with a local switch, the underlying checks are:

```sh
opam list --switch=. --installed --columns=name,version
opam exec --switch=. -- ocamlopt -config
opam exec --switch=. -- dune build --profile dev @all
opam exec --switch=. -- dune runtest
opam exec --switch=. -- dune build @fmt
```

- Prefer the affected target while iterating. Run the project's full gate before finishing. The playground's `dev` profile treats enabled warnings as errors. Dune's `@lint` runs separately configured linters.
- Check the installed formatter package with `opam list`. The pinned OxCaml OCamlFormat build may print `unknown` from `ocamlformat --version`. Use `dune fmt` to apply edits, then check with `dune build @fmt`. Inspect Cram diffs before promoting the specific changed `.t` files.
- Use the same PPX preview across Jane Street libraries in a switch. The playground uses `v0.18~preview.133.03+642` for S-expression deriving, `ppx_expect`, and Capsule. Its `demos` profile keeps those dependencies out of the default check. Try `just demo --list` for typed GADTs, modules, effects, and Menhir. [Demo sources](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/demos.md)
- For API documentation, use Dune's `@doc-private` in the playground. Its `just setup-doc` pins the odoc revision and switches metadata to resolve the ox9 compatibility issue. Only reuse that workaround for the same solver conflict. For Why3, the playground uses a separate pinned Nix build to avoid a PPX conflict, with a temporary solver configuration. Keep these isolated from the normal OCaml check. [Proof and API documentation](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/README.md)

## Build reuse and coverage

Use a stable profile and build directory for incremental work. To isolate optional Wasm or server build outputs, create the parent directory first and pass an absolute `--build-dir` to Dune. Use `-j` to limit peak resource usage. For a cache experiment, hold the build path and inputs fixed, enable `--cache=enabled`, and compare executed commands between the cold and restored builds with `dune trace commands --trace-file <trace>`. Compare elapsed time separately from whether compilation was avoided. Cache data may need `--cache-storage-mode=copy` across filesystems.

Add `(instrumentation (backend bisect_ppx))` to the libraries under measurement and collect fresh coverage data from `dune runtest --instrument-with bisect_ppx --force`. Use an ordinary build for timing. When the OxCaml PPX constraints prevent installation of Bisect_ppx, test the same portable domain and workflow modules and seeds in a separate stock OCaml environment. Report that denominator as portable-module coverage. Inspect uncovered branches alongside Cram and integration checks. [Build and coverage reproduction](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/build-and-coverage.md)
