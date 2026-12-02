# Changelog

## [Unreleased]

### Changed

- Each top-level skill has a `SKILL.md` and bundles the guides and scripts it needs. Repository tooling in `docs/`, `scripts/`, and `tools/`, hidden directories, and folders prefixed with `_` are exempt. The repository now checks this layout and checks that shared resources bundled with skills stay in sync.
- The frontend weekly review bundles its performance and security guides. `oss-maintainer-persona` bundles its writing guides and lint script.
- Reviewed public skill entrypoints and aligned activation conditions, installation scope, and shared frontend guidance after consolidation.

### Fixed

- The generated skill router catalog now lists Git-tracked public entrypoints and excludes local-only skills. Frontmatter validation checks required fields and the install directory naming convention.
- The Playwright CI examples install the browsers configured for each job. Frontend performance reviews report field Core Web Vitals and Lighthouse lab measurements separately.

### Install path changes


Replace old paths in `apm.yml` and install commands. For each destination below, use `mizchi/skills/<directory>`. Use the destination skill name when invoking a consolidated skill.

| Previous skills | Destination directory |
| --- | --- |
| `aws-practice`, `aws-ecs-codedeploy-blue-green`, `aws-ecs-service-connect-ipv6`, `aws-github-oidc-scoped-role`, `aws-vault-mfa-iam` | [`aws`](aws/) |
| `gleam-practice` | [`gleam`](gleam/) |
| `metal-practice` | [`metal`](metal/) |
| `moonbit-practice`, `moonbit-js-binding` | [`moonbit`](moonbit/) |
| `npm-release`, `node-sqlite-vec` | [`nodejs`](nodejs/) |
| `cloudflare-practice`, `cloudflare-deploy`, `cloudflare-access-app-setup`, `cloudflare-mbt-worker-bundle`, `cloudflare-workers-cd-rollback`, `cloudflare-workers-otel-utels`, `void-app`, `utels-project-bootstrap` | [`cloudflare`](cloudflare/) |
| `actions-ci-tuning`, `gh-fix-ci`, `upstream-fix-and-pin`, `ast-grep-practice` | [`github-develop`](github-develop/) |
| `sql-lint`, `sql-plan-audit`, `sql-schema-audit`, `sql-security`, `sqlc-gen-moonbit-safety` | [`database`](database/) |
| `frontend-review-*`, `frontend-expert`, `frontend-ops-expert`, `react-expert` | [`frontend`](frontend/) |
| `dep-lib-review`, `security-expert` | [`security`](security/) |
| `hyperfine-benchmark`, `performance-expert` | [`performance`](performance/) |
| `playwright-test` | [`e2e`](e2e/) |
| `apm-usage`, `optimizing-descriptions`, `publish-agent-skill`, `skill-finder`, `skill-selector` | [`skills`](skills/) |
| `conventional-changelog`, `extract-glossary`, `repo-retrospective` | [`oss-maintainer`](oss-maintainer/) |
| `maintainer-persona` | [`oss-maintainer-persona`](oss-maintainer-persona/) |
| `natural-writing-en`, `natural-writing-ja`, `ai-index` | [`natural-writing`](natural-writing/) |
| `tech-article-reproducibility` | [`mizchi-blog-style`](mizchi-blog-style/) |
| `opentelemetry`, `otel-node` | [`otel`](otel/) |
| `formal-methods-reconciler`, `formal-methods-drift-guard` | [`formal`](formal/) |
| `k8s-crd-from-typed-schema` | [`infra`](infra/) |
| `blast-radius` | [`refactoring`](refactoring/) |
| `rex-control` | [`rex`](rex/) |
| `zed-extension-development` | [`zed`](zed/) |

The `aws-practice`, `gleam-practice`, and `metal-practice` invocation names keep their suffix. Their install directories use the shorter names shown above.

### Added

- [`lean`](lean/) covers Lean 4 projects, proof checking, and axiom audits, with a pinned minimal Lake project.
- [`ocaml`](ocaml/) adapts the play-oxcaml guides for opam and Dune, CLI and Eio applications, Wasm, and OxCaml locality and performance.
- [`rust`](rust/) covers Cargo workspaces, toolchain pins, checks, and benchmarks. [`python`](python/) covers standalone CLI helpers and regression tests.
- The [Rust OSS template](oss-maintainer/assets/example-rust-project/CONTRIBUTING.md#enable-cratesio-publishing) supports tag-triggered crates.io Trusted Publishing via GitHub Actions OIDC. The [Node.js guide](nodejs/references/npm-release/guide.md) covers npm Trusted Publishing.

### Removed from active skill discovery

- [Archived guides](_deprecated/) retain `dotenvx`, `multi-agent-orchestration`, `nix-setup`, `playwright-cli`, `review-image`, and `stryker-js` for reference. The [MoonBit Nix guide](moonbit/references/practice/reference/nix.md) covers the retained MoonBit-specific workflow.
- [`translate-programming-language`](_experiments/translate-programming-language/) is available as an experiment. Open its guides directly.
- `vlmkit` and `flaker-storage-cache-on-ci` are maintained in their own repositories. [Upstream skills](README.md#upstream-skills-not-in-this-repo)
- Retired the standalone `pi-coding-agent`, `retrospective-codify`, and `ts2moonbit-migration` guides.
