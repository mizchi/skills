# Dune projects and incremental tests

Start from the project's `dune-project`, package metadata, and pinned compiler
environment. Check `dune --version` inside that environment. The installed
binary determines available commands and `(lang dune ...)` selects the syntax
and defaults used by the project. The examples use Dune 3.22.2 and language
3.20. `dynamic_include` is available from language 3.14.
[Project configuration](https://dune.readthedocs.io/en/stable/reference/dune-project/index.html) ·
[Versioned rule generation](https://dune.readthedocs.io/en/stable/howto/rule-generation.html)

## Lay out the project

| Path | Responsibility |
| --- | --- |
| `dune-project` | Project language version, package metadata, and project-wide options. Keep package dependencies in the project's existing metadata or opam files. |
| `dune-workspace` | Optional build contexts and toolchain configuration. Keep the default context for projects that use one compiler and backend. |
| `lib/` | Reusable modules with a `(library ...)` stanza. The library's `name` is its internal Dune name. Add a `public_name` when downstream packages should install and use it. |
| `bin/` | A thin `(executable ...)` entry point that depends on the library. Keep command parsing and process I/O at the entry point. |
| `test/` | Native `(test ...)` executables, Cram cases, and the fixture inputs they read. Colocated unit tests can live next to their library. Use `(modules ...)` to assign module ownership when stanzas share a directory. |
| `_build/` | Generated files, executables, action traces, and local incremental state. Keep it out of version control. |

In a small library and CLI project, `lib/dune` can use
`(library (name sample_core))`, `bin/dune` can use
`(executable (name main) (libraries sample_core))`, and `test/dune` can use
`(test (name core_test) (libraries sample_core))`. Libraries are wrapped by
default, so consumers reach an implementation module through its library
namespace, such as `Sample_core.Model`.
[Library stanzas](https://dune.readthedocs.io/en/stable/reference/dune/library.html) ·
[Minimal CLI and Cram project](../assets/minimal-project/README.md)

## Use the build graph from the CLI

Run these commands in the pinned environment. With a local switch, prefix them
with `opam exec --switch=. --` when the switch is not active.

| Command | Use |
| --- | --- |
| `dune build @all` | Build the declared targets across the workspace. |
| `dune exec ./bin/main.exe -- arg` | Build and run the CLI with its arguments. |
| `dune runtest test` | Run tests in `test/` and its descendants. Use `-w` to repeat the request on edits when watch support is installed. |
| `dune build @test/runtest` | Request the recursive test alias as part of a build. `@@test/runtest` addresses the alias in `test/` only. |
| `dune build @all @runtest @fmt` | Build, test, and verify formatting in one graph. Use `dune fmt` to apply formatting and inspect the diff. |
| `dune build --force @runtest` | Rerun test actions attached to the aliases, including when their inputs are unchanged. |
| `dune build --force --cache=disabled @runtest` | Rerun the tests with the shared artifact cache disabled for this build. Unchanged artifacts in the local build directory can still be reused. |

`dune runtest` selects a build context for its test paths. Use explicit build
aliases when a multi-context workspace needs a particular graph. Keep the
profile and build directory stable when comparing incremental runs. A task
wrapper can map its normal check to the ordinary aliases and its full check to
`--force`. Forward the cache setting to child Dune processes if the wrapper
runs any. For fresh compilation, use a separate build directory and disable
the shared cache there as well.
[CLI](https://dune.readthedocs.io/en/stable/usage.html) ·
[Aliases](https://dune.readthedocs.io/en/stable/reference/aliases.html) ·
[Shared cache configuration](https://dune.readthedocs.io/en/stable/reference/config/cache.html)

## Declare the inputs of incremental tests

Dune can reuse a successful test action when its rule and declared inputs
match. Let the build graph decide what to rerun, including when a library or a
transitive fixture changes. Use `(test ...)` for in-process assertions, Cram
for CLI output and exit status, and a custom alias for other file-driven
checks. Prefer the smallest action that observes the behavior.
[Writing and running tests](https://dune.readthedocs.io/en/stable/tests.html)

For a concrete example, create `test/fixtures/root.txt` with `dependency.txt`
on its first line and `test/fixtures/dependency.txt` containing `ready`. Use
this `test/dune` under a project with `(lang dune 3.20)`.

```dune
(data_only_dirs fixtures)

(test
 (name fixture_test)
 (modules fixture_test)
 (deps (source_tree fixtures) (sandbox always)))
```

Create `test/fixture_test.ml`.

```ocaml
let read path = In_channel.with_open_bin path In_channel.input_all

let () =
  let imported = read "fixtures/root.txt" |> String.trim in
  let value = read (Filename.concat "fixtures" imported) |> String.trim in
  if value <> "ready" then failwith "the imported fixture must contain ready";
  print_endline "fixture check passed"
```

Run `dune build @test/runtest` twice. The second run can reuse the action.
Change `dependency.txt` to `broken` and repeat the same command. It should rerun
and fail with the fixture assertion. Restore the file and check that the suite
passes. Run with `--force` and verify the success message appears again. After
the first build, use tracing to distinguish a skipped test process from a fast
one.

```sh
dune build @test/runtest --trace-file=_build/warm.csexp
dune trace commands --trace-file=_build/warm.csexp
dune build --force @test/runtest --trace-file=_build/forced.csexp
dune trace commands --trace-file=_build/forced.csexp
```

- Declare the dependency roots as Dune sees them. Use exact file dependencies
  for small input sets, `(source_tree ...)` for a small data tree, and
  `(glob_files_rec ...)` when a loader has a known source extension and search
  root. Include transitive imports, snapshots, and files that control lookup.
- Use `(data_only_dirs ...)` for vendor or fixture trees so Dune tracks the
  files without interpreting their Dune stanzas. Include hidden directories
  such as `.snap` explicitly with `(dirs :standard .snap)` where needed.
- Read relative to the action's working directory or pass the sandbox's
  workspace root with `(chdir %{workspace_root} ...)`. A path into the live
  source checkout can bypass the materialized inputs and make reuse unsound.
- Declare behavior-changing environment variables with `(env_var NAME)` and
  tools as named dependencies or `%{exe:...}` / `%{bin:...}` references. For
  inputs that genuinely cannot be tracked, `(universe)` makes the action
  ineligible for reuse. Keep it on the smallest affected action.

[Dependency specification](https://dune.readthedocs.io/en/stable/concepts/dependency-spec.html) ·
[Data-only directories](https://dune.readthedocs.io/en/stable/reference/dune/data_only_dirs.html)

## Generate rules from a file inventory

Use explicit stanzas for fixed suites. When files define the cases, an OCaml
generator can emit Dune `rule` stanzas from a sorted, declared input inventory.
Use a checked-in `include` if reviewing the generated graph in Git is useful.
Use `dynamic_include` when additions should appear on the next build without a
promotion step. Generate in one directory and load in a different directory
outside any recursive glob that feeds the generator. A glob through the loading
directory can create a dependency cycle.

For example, place `gen.ml` next to this configuration. Have it emit rules
with paths relative to `cases/`, such as `../fixtures/example.input`.

```dune
(executable (name gen) (modules gen))

(subdir generate
 (rule
  (deps (:inputs (glob_files ../fixtures/*.input)))
  (action (with-stdout-to checks.inc (run %{exe:../gen.exe} %{inputs})))))

(subdir cases
 (dynamic_include ../generate/checks.inc))
```

An alias whose action captures an expected failure can use Dune directly. This
example runs an existing CLI with a failing fixture, requires exit status 1,
and compares the diagnostic with a checked-in file.

```dune
(rule
 (alias check-rejection)
 (deps
  (:cli ../bin/main.exe)
  (:input fixtures/rejected.txt)
  expected_error.txt
  (sandbox always))
 (action
  (no-infer
   (progn
    (with-stderr-to actual_error.txt
     (with-accepted-exit-codes 1 (run %{cli} %{input})))
    (diff expected_error.txt actual_error.txt)))))
```

`no-infer` keeps the captured file local to the sandbox. With explicit
dependencies and no inferred file target, `--force` reruns the alias action
including the CLI invocation. Use a named file target when the output is a
reusable build artifact and test a warm and forced run with the trace commands
above.

Independent actions can run concurrently under Dune's job budget. Split slow
suites that run many cases in one executable into deterministic shards, then
run those shards in one Dune `(concurrent ...)` action or as independent test
rules. Verify equal case identities and failure reporting before choosing the
shard count. Use `-j` or `DUNE_JOBS` to bound concurrent commands and measure
the full suite as well as the isolated slow suite.
[Rule generation](https://dune.readthedocs.io/en/stable/howto/rule-generation.html) ·
[Concurrent actions](https://dune.readthedocs.io/en/stable/reference/actions/concurrent.html)

## Put source audits under `@lint`

Attach a checker for each module of one library through the library's `lint`
field. Dune supplies `%{input-file}` and runs the action from the build context
root. The checker reads that file and uses its exit status to report success
or failure.

```dune
(library
 (name sample)
 (lint (action (run %{exe:../tools/check_source.exe} %{input-file}))))
```

For a workspace policy that selects files across libraries, such as an AST
audit of production I/O, attach a custom rule to the same alias. This example
lives in the root `dune` file. The checker executable and both source paths
participate in the rule's dependency graph.

```dune
(rule
 (alias lint)
 (deps (:sources lib/sample.ml lib/sample.mli) (sandbox always))
 (action (run %{exe:tools/check_source.exe} %{sources})))
```

Generate one rule per directory when the checker can audit those files
independently. This groups implementations with interfaces and limits process
startup overhead. A policy that needs cross-file information must include the
whole relevant input set in its rule. Pass the declared source list to the
checker and run it in the sandbox. If the checker changes, its executable
dependency invalidates the previous results. Keep workspace introspection that
invokes Dune itself in the outer task wrapper, where it can run before the
build holds the workspace lock.

Run `dune build @lint` directly for a focused audit. Request `@lint` alongside
tests in the usual verification build, and use `dune build --force @lint` for
a full audit replay. Verify the granularity with a trace of a warm run, an
edit to an interface, and an added production source. An excluded test-only
file should leave the audit rules reusable.
[Lint alias](https://dune.readthedocs.io/en/stable/reference/aliases/lint.html) ·
[Library lint field](https://dune.readthedocs.io/en/stable/reference/dune/library.html#lint) ·
[Rule dependencies](https://dune.readthedocs.io/en/stable/reference/dune/rule.html) ·
[Sandboxing](https://dune.readthedocs.io/en/stable/concepts/sandboxing.html)

## Verified project examples

agda-oxcide uses a sandboxed conformance test with Dune-tracked fixture roots
and CLI examples split across eight shards. Its wrapper keeps the normal check
incremental and maps the explicit full, uncached check to forced Dune actions
and fresh upstream Agda proof checks. On the measured machine, an unchanged
warm check went from 5.94 s to 2.35 s. A scratch run confirmed that changing a
transitive fixture import reran the conformance action.
[Fixture rules](https://github.com/ubugeeei-prod/agda-oxcide/blob/6ec120f/.x/fixtures/dune) ·
[Measurement and invalidation test](https://github.com/ubugeeei-prod/agda-oxcide/blob/6ec120f/.x/decisions/0343_run_development_checks_incrementally.md)

The same project generates an alias rule from the implementation inventory for
colocated Agda specifications. A sandboxed diagnostic diff checks an expected
rejection. The recorded Dune trace had zero CLI processes on the unchanged run
and three on the forced run, including the rejection.
[Rule generation and rejection test](https://github.com/ubugeeei-prod/agda-oxcide/blob/a58372f/.x/decisions/0345_generate_agx_specification_checks_with_dune.md)

The project's production I/O policy uses a generated `@lint` rule per source
directory. Dune tracked 133 source and interface files across 40 audit actions.
The warm trace ran zero audit actions. Editing one interface in a two-directory
probe reran just that directory, adding a test-only file reran none, and adding
a directory with a forbidden I/O call generated a rule and failed the alias.
[Incremental I/O audit and trace results](https://github.com/ubugeeei-prod/agda-oxcide/blob/3e3853e/.x/decisions/0352_incremental_io_boundary_lint.md)
