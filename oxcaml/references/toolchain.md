# OxCaml toolchain

Keep the compiler and compatible Dune, formatter, and PPX packages in
the same opam switch. The pinned playground uses OxCaml `5.4.0-ox9`,
Dune `3.22.2+ox`, OCamlFormat `0.29.0+ox`, and `qcheck-core` `0.91`.
Use the target project's pins when adapting its examples.
[Playground recipes](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/justfile)

In a fresh playground checkout, `just setup` creates a local switch
and `just check` builds, tests, and checks formatting. On Apple Silicon,
building the compiler from source temporarily used about 15 GiB in
`_opam/`. Reuse an existing compatible switch for a small experiment.
[Playground setup](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/README.md#セットアップ)

```sh
opam list --switch=. --installed --columns=name,version
opam exec --switch=. -- ocamlopt -config
opam exec --switch=. -- dune build --profile dev @all
opam exec --switch=. -- dune runtest
opam exec --switch=. -- dune build @fmt
```

- Check the installed OCamlFormat package with `opam list`. The pinned
  OxCaml build may print `unknown` from `ocamlformat --version`.
- Match the Jane Street PPX preview across the switch. The playground
  uses `v0.18~preview.133.03+642` for S-expression deriving, `ppx_expect`,
  and Capsule. Its `demos` profile keeps those dependencies out of the
  default check. [Demo sources](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/demos.md)
- The playground's `just setup-doc` pins an odoc revision and switches
  package metadata for an ox9 solver conflict. Its Why3 check uses a
  separate pinned Nix build and temporary solver configuration to avoid
  a PPX conflict. Reuse the workarounds only for the corresponding
  conflicts. [Proof and API documentation](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/README.md)
- If the switch's PPX constraints rule out Bisect_ppx, use a separate
  stock OCaml environment to test the same portable modules with the same
  seeds. Report that denominator as portable-module coverage.
  [Build and coverage reproduction](https://github.com/mizchi/play-oxcaml/blob/687efe34d601faabc13d638f046a8335964a6b46/docs/build-and-coverage.md)
