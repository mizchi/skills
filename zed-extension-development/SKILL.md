---
name: zed-extension-development
description: Build and debug Zed language extensions with Tree-sitter and LSP. Use when authoring a dev extension, packaging a native server, or porting a VS Code preview or interactive widget to Zed.
---

# Develop a Zed language extension

Start with the action the user wants to perform in a real file. Record the Zed version (`zed --version`) and inspect the extension manifest and the existing grammar or server. Pick the smallest Zed feature that can deliver that action.

| What the user needs | Implementation |
| --- | --- |
| Highlight keywords, strings or declarations | Register a Tree-sitter grammar and ship `highlights.scm`. This works without a Rust extension crate. |
| Show a type in the source editor, report errors or apply a fix | Connect the language server. Use standard LSP hover, diagnostics or code actions when the server supports them. |
| Keep a textual result beside the source | Update a generated Markdown file and open its Zed preview in a split. |
| Inspect subexpressions inside the result, expand traces or click widgets | Check the target release's extension API. For the Markdown and browser approaches tested with Zed 1.30.2, read [Live previews and interactive views](references/live-previews.md). |

## Wire the language

Keep these identifiers explicit when deriving an extension from an existing one. A file can highlight correctly even when its server registration never matches. [Language extension format](https://zed.dev/docs/extensions/languages)

| Location | Example from Lean | What must match |
| --- | --- | --- |
| `extension.toml` → `id` | `lean4` | Installed extension identity. A dev install overrides a registry install with the same ID. |
| `extension.toml` → `[grammars.lean]` | `repository`, `rev` | Pin the parser commit used to write the queries. |
| `languages/lean4/config.toml` | `name = "Lean 4"`, `grammar = "lean"`, `path_suffixes = ["lean"]` | The grammar key selects the parser. The suffix selects the language for a file. |
| `extension.toml` → `[language_servers.lean4-lsp]` | `languages = ["Lean 4"]` | Use the exact language name from `config.toml`. The server key identifies its settings and is passed to the extension. |

Place `highlights.scm` beside `config.toml`. In a file containing the target construct, use **dev: open syntax tree view** to find its actual node and **dev: open highlights tree view** to inspect the capture. For a repeatable check, query the pinned parser and inspect the token and capture. For example, from the Lean extension root after a dev install, the following command reports `def` as `keyword` on the third line. [Zed actions](https://zed.dev/docs/all-actions)

```sh
tree-sitter query -p grammars/lean languages/lean4/highlights.scm Scratch.lean
```

## Launch the language server

A Rust adapter is a `cdylib` using `zed_extension_api`. Implement `zed::Extension::language_server_command`, return a `zed::Command` with the executable and separate arguments, and register the adapter with `zed::register_extension!`. Check the crate version against the target Zed release. [Extension development](https://zed.dev/docs/extensions/developing-extensions)

- Resolve the server in the worktree environment with `worktree.which`. Use `LspSettings::for_worktree` for configured binary paths and arguments. When launch depends on project layout, read the project marker through the worktree and exercise both a project and a standalone file.
- Build the Rust extension for `wasm32-wasip2`. A server or stdio proxy is a separate executable for the OS and architecture where Zed starts it. In a Cargo workspace, select each package and target explicitly. For example, the Lean extension builds the host with `cargo build --release -p lean-proxy` and the adapter with `cargo build --release --target wasm32-wasip2 -p zed-lean-extension`.
- A checkout-relative helper can serve a local dev install. A path embedded by `env!("CARGO_MANIFEST_DIR")` points to the build machine. For distribution, resolve an installed executable or obtain the matching release asset in the extension work directory. Test startup with the source checkout unavailable. [Extension installation directories](https://zed.dev/docs/extensions/installing-extensions)

## Verify from Zed

1. Use **zed: install dev extension** and select the directory containing `extension.toml`. A temporary data directory (`zed --user-data-dir "$(mktemp -d)" /path/to/fixture` on Unix) is useful when testing an ID already installed in the normal profile. If prompted, trust the fixture project. Grammar builds use the WASI SDK, which Zed can download on demand. [Dev install and build prerequisites](https://zed.dev/docs/extensions/developing-extensions)
2. Open a fixture by its real file extension. Check the detected language, inspect a capture, then invoke the requested feature. For a server, change a value **without saving** and assert the new diagnostic, hover or preview value. This catches tests that accidentally read from disk.
3. For install or compilation errors, open **zed: open log**. For missing LSP behavior, open **dev: open language server logs**, select the server and inspect initialization and the request produced by the user action. Record the observed value and whether the check ran inside Zed, through a protocol client or in a browser. [Zed actions](https://zed.dev/docs/all-actions)

If registry publication is requested, check the current prerequisites, test the exact submission commit in Zed, and match the registry manifest version to the extension manifest at the pinned submodule commit. [Publishing prerequisites](https://zed.dev/docs/extensions/publishing/prerequisites) · [Publishing guide](https://zed.dev/docs/extensions/publishing/publishing-guide)
