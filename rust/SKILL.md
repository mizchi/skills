---
name: rust
description: Use when building, testing, or maintaining a Rust Cargo workspace, including toolchain pins, workspace-wide checks, and crate benchmarks.
---

# Rust

Read the root `Cargo.toml`, `rust-toolchain.toml`, and the repository's check task before making changes. Use the existing task when it defines CI or enables required features.

- For a new workspace, put packages under `crates/<name>/` and declare members in a virtual root manifest. Set its resolver explicitly to match the selected edition. Keep the workspace lockfile under version control.
- Pin the exact compiler and required components in `rust-toolchain.toml` so rustup applies the same version locally and in CI. Preserve the existing edition and MSRV unless the change calls for raising them.
- Verify a narrow change with `cargo test -p <crate>`. For workspace changes, use the project's feature matrix and run the workspace gate. When the project has no equivalent task, start with these commands:

  ```sh
  cargo fmt --all -- --check
  cargo clippy --workspace --all-targets --locked -- -D warnings
  cargo test --workspace --locked
  ```

- Put Criterion benchmarks in the owning crate's `benches/` directory and declare the target with `harness = false`. Use `cargo bench -p <crate> --bench <name> -- --test` as a smoke check. Compare measurements with the same toolchain, profile, and features.

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

In Rust this includes `#[ignore]`, a new `#[allow(...)]`, dropping `-D warnings` or `--locked` from the gate, and accepting `insta` snapshots without review.
