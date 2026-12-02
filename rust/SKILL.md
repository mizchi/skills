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
