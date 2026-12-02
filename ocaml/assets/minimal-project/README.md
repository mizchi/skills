# Minimal OCaml project

Copy this directory into your workspace. Run these commands from the copy with OCaml and Dune 3.0 or newer available in your shell or opam switch.

```sh
dune build
dune exec ./main.exe  # prints 42
dune runtest
```

The project uses only the standard library and builds with OCaml or OxCaml. The [Cram test](main.t) checks the output of the built executable. [Dune Cram reference](https://dune.readthedocs.io/en/stable/reference/dune/cram.html)

When the copy is the root of a GitHub repository, the [CI workflow](.github/workflows/ci.yml) builds it and runs the same Cram test on pushes and pull requests. CI uses OCaml 5.5.2 and Dune 3.22.2.
