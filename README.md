# mizchi/skills

A collection of agent skills maintained by [@mizchi](https://github.com/mizchi), distributed via [APM](https://github.com/microsoft/apm) (Agent Package Manager).

Each directory is a standalone skill following the [agentskills.io](https://agentskills.io/specification) open standard.

## Install

Install an individual skill (global / user scope):

```sh
apm install -g mizchi/skills/<skill-name>
```

Or add to a project's `apm.yml`:

```yaml
dependencies:
  apm:
    - mizchi/skills/<skill-name>
```

Pin to a tag:

```sh
apm install -g mizchi/skills/<skill-name>#v0.1.0
```

These follow the open [Agent Skills](https://agentskills.io) format, so any
compatible agent (Claude Code, Codex, opencode, Gemini CLI, Cursor, …) can use
them without APM. Each skill's README shows a `npx skills add` command (the
[`skills`](https://github.com/vercel-labs/skills) CLI, installs into every
detected agent) and a raw `npx degit` folder copy as alternatives:

```sh
npx skills add mizchi/skills --skill <skill-name>
```

Every skill directory carries its own `README.md` with copy-paste install
examples, generated from the skill's `SKILL.md` frontmatter. Regenerate them all
after editing any frontmatter:

```sh
pkf run gen:readme     # write / sync every skill README
pkf run check:readme   # CI: verify they are in sync
```

## Skills

### Frontend

A toolkit for frontend consulting engagements. Install skills from `mizchi/skills/<skill-name>`.

| Skill | Install path | Description |
| --- | --- | --- |
| [frontend-review-triage](frontend-review-triage/) | `frontend-review-triage` | Day 0 initial assessment — scorecard, top 3 risks, app classification. |
| [frontend-review-ci](frontend-review-ci/) | `frontend-review-ci` | CI timing analysis — bottleneck identification, sharding/cache/concurrency recommendations. |
| [frontend-review-hygiene](frontend-review-hygiene/) | `frontend-review-hygiene` | Code quality — TypeScript strictness, lint, dead code, duplication. |
| [frontend-review-deps](frontend-review-deps/) | `frontend-review-deps` | Dependency health — freshness, CVE triage with attack-vector weighting, Tier 1/2/3 library detection. |
| [frontend-review-testing](frontend-review-testing/) | `frontend-review-testing` | Testing posture — vitest coverage, Playwright config, VRT setup. |
| [frontend-review-security](frontend-review-security/) | `frontend-review-security` | Security review — HTML sinks, auth/token storage, route guards, env var exposure, AI self-pentest. |
| [frontend-review-state](frontend-review-state/) | `frontend-review-state` | State management architecture — server/URL/form/UI classification, Jotai/Zustand/Redux anti-patterns. |
| [frontend-review-performance](frontend-review-performance/) | `frontend-review-performance` | Rendering performance — profiler-first, memo correctness, virtual scroll, useTransition. |
| [frontend-review-weekly](frontend-review-weekly/) | `frontend-review-weekly` | Weekly orchestrator — runs all domain skills, diffs KPIs, files repeat-finding issues. |

Perspective sub-skills (invoked by `frontend-review-weekly`): `frontend-expert`, `react-expert`, `performance-expert`, `security-expert`, `frontend-ops-expert`.

### Node.js

| Skill | Install path | Description |
| --- | --- | --- |
| [node-sqlite-vec](node-sqlite-vec/) | `node-sqlite-vec` | Combine Node 24+ `node:sqlite` with the `sqlite-vec` extension — extension load, vec0 BigInt rowids, why vitest fails, CLI shebang. |
| [pi-coding-agent](pi-coding-agent/) | `pi-coding-agent` | Embed `@mariozechner/pi-coding-agent` as a coding-agent runtime in Node scripts, write pi extensions (plugins) with `pi.registerTool` / `pi.on`, package and `pi install` from npm/git, SDK vs `pi --mode rpc`. |

### AWS

| Skill | Install path | Description |
| --- | --- | --- |
| [aws-ecs-codedeploy-blue-green](aws-ecs-codedeploy-blue-green/) | `aws-ecs-codedeploy-blue-green` | ECS blue/green — recommends ALB-native weighted routing; covers CodeDeploy for teams already using it. |
| [aws-ecs-service-connect-ipv6](aws-ecs-service-connect-ipv6/) | `aws-ecs-service-connect-ipv6` | Diagnose and work around ECS Service Connect DNS aliases returning IPv6 addresses to IPv4-only Fargate tasks. |
| [aws-github-oidc-scoped-role](aws-github-oidc-scoped-role/) | `aws-github-oidc-scoped-role` | GitHub Actions OIDC trust pattern — `job_workflow_ref` scoping vs `sub` alone, Bedrock cross-region inference ARNs, required `aws-marketplace` permissions, ReadOnlyAccess + explicit Deny for AI agent roles. |
| [aws-vault-mfa-iam](aws-vault-mfa-iam/) | `aws-vault-mfa-iam` | Configure aws-vault for IAM APIs blocked by MFA-required policies; FIDO2 passkey + virtual TOTP setup. |

### Cloudflare

| Skill | Install path | Description |
| --- | --- | --- |
| [void-app](void-app/) | `void-app` | Build full-stack apps with Void and Vite+ — React Pages, typed loaders/actions/forms, D1 migrations, tests, and deployment. [日本語チートシート](void-app/SKILL-ja.md) |
| [cloudflare-deploy](cloudflare-deploy/) | `cloudflare-deploy` | Deploy Workers and platform resources through cf and typed configuration. |
| [cloudflare-access-app-setup](cloudflare-access-app-setup/) | `cloudflare-access-app-setup` | One-shot Cloudflare Access self-hosted application provisioning via the API — app + email allowlist policy + service token. |
| [cloudflare-workers-otel-utels](cloudflare-workers-otel-utels/) | `cloudflare-workers-otel-utels` | Cloudflare Worker telemetry — OTLP traces / metrics / logs + utels error tracking + D1 Proxy slow-query warnings. |
| [cloudflare-mbt-worker-bundle](cloudflare-mbt-worker-bundle/) | `cloudflare-mbt-worker-bundle` | Bundle a Cloudflare Worker that combines MoonBit core code with a TypeScript entry. |

### SQL

| Skill | Install path | Description |
| --- | --- | --- |
| [sql-lint](sql-lint/) | `sql-lint` | Static lint for sqlc-style SQL catalogs — duplicate query names, missing semicolons, SELECT *, double-wildcard LIKE. |
| [sql-plan-audit](sql-plan-audit/) | `sql-plan-audit` | Run EXPLAIN QUERY PLAN against every query in a sqlc catalog and diff plans against baseline. |
| [sql-schema-audit](sql-schema-audit/) | `sql-schema-audit` | Index coverage and N+1 review aids for SQLite/D1 schemas with a sqlc catalog. |
| [sql-security](sql-security/) | `sql-security` | SQL injection screening for host code (MoonBit / TS / Rust) plus secretlint setup notes. |
| [sqlc-gen-moonbit-safety](sqlc-gen-moonbit-safety/) | `sqlc-gen-moonbit-safety` | Post-generation safety checks for sqlc-gen-moonbit + Cloudflare D1 — BigInt-bind hangs (D1 1101) and SQL placeholder mix. |

### Languages

| Skill | Install path | Description |
| --- | --- | --- |
| [moonbit-practice](moonbit-practice/) | `moonbit-practice` | MoonBit code generation best practices — syntax, tests, benchmarks, FFI, Nix, mbtx. |
| [moonbit-js-binding](moonbit-js-binding/) | `moonbit-js-binding` | Write MoonBit bindings to JavaScript with `extern "js"` (Promises, opaque types, esm/cjs/iife). |
| [gleam-practice](gleam-practice/) | `gleam-practice` | Build and review Gleam projects on the Erlang target (Wisp + Mist, OTP, just, CI). |
| [translate-programming-language](translate-programming-language/) | `translate-programming-language` | Plan and execute language-to-language migrations with behavior parity — oracles, fixtures, parity tests, compatibility layers. |
| [ts2moonbit-migration](ts2moonbit-migration/) | `ts2moonbit-migration` | Migrate TypeScript to MoonBit on the `js` target — JS-compatible exported boundary over an idiomatic MoonBit core, using mizchi/js, mizchi/x, mizchi/npm_typed; contract capture, type classification, `.d.ts` diff gate, parity verification. |

### Graphics / GPU

| Skill | Install path | Description |
| --- | --- | --- |
| [metal-practice](metal-practice/) | `metal-practice` | Apple Metal rendering and compute — MetalKit, shader ABI, resource synchronization, Metal 4, GPU validation and profiling. |

### Testing / Browser

| Skill | Install path | Description |
| --- | --- | --- |
| [hyperfine-benchmark](hyperfine-benchmark/) | `hyperfine-benchmark` | Command-level benchmarks with hyperfine 2.x — 2.0 migration, choosing a metric that can show the change (wall time vs instructions vs memory), noise control, vetting a number, CI regression checks. |
| [playwright-cli](playwright-cli/) | `playwright-cli` | Run Playwright via terminal CLI (test runner, codegen, screenshot, CI sharding). |
| [stryker-js](stryker-js/) | `stryker-js` | Measure JavaScript/TypeScript test quality with StrykerJS; run Git diff mutations in CI and use surviving mutants to improve assertions locally. Includes setup snippets and AI-readable reports. |
| [playwright-test](playwright-test/) | `playwright-test` | Playwright Test (E2E) best practices — no fixed waits, network triggers, DnD, CI sharding/retry. |

### AI / VLM

| Skill | Install path | Description |
| --- | --- | --- |
| [review-image](review-image/) | `review-image` | Review screenshots or generated images with OpenRouter vision models via Deno scripts; includes a strict CI `pass|fail` wrapper for VRT prechecks. |
| [vlmkit](vlmkit/) | `vlmkit` | Entry-point for `@mizchi/vlmkit` — VLM-driven frontend toolkit (visual regression, markup synthesis from screenshots, design-token / theme / a11y / i18n audits, 2-stage VLM+LLM CSS auto-repair). Routes to 5 detailed sub-skills shipped under the vlmkit repo's `.claude/skills/`. |

### Formal Methods

| Skill | Install path | Description |
| --- | --- | --- |
| [formal-methods-reconciler](formal-methods-reconciler/) | `formal-methods-reconciler` | Reconcile specs, docs, code, tests, config, logs, and incidents with formal-methods checks — start from confirmed bug classes, not an inferred oracle; measure what the check catches with mutants; rule out vacuous proofs and sorry/axiom escapes; report each claim with its oracle, scope and method. |
| [formal-methods-drift-guard](formal-methods-drift-guard/) | `formal-methods-drift-guard` | Maintain existing formal models by checking spec/code/model drift, classifying stale claims, and translating verifier changes into domain questions. |

### Tooling / Infra

| Skill | Install path | Description |
| --- | --- | --- |
| [apm-usage](apm-usage/) | `apm-usage` | Use APM (Agent Package Manager) to manage agent skills and dependencies. |
| [zed-extension-development](zed-extension-development/) | `zed-extension-development` | Build Zed language extensions with Tree-sitter, native language servers, Markdown split previews and interactive browser views. |
| [ast-grep-practice](ast-grep-practice/) | `ast-grep-practice` | Run ast-grep as a project lint tool — `sgconfig.yml`, fix/rewrite rules, constraints, CI. |
| [chezmoi-management](chezmoi-management/) | `chezmoi-management` | mizchi's personal chezmoi dotfiles workflow (diff/apply, skill placement, APM vs chezmoi boundary). |
| [conventional-changelog](conventional-changelog/) | `conventional-changelog` | Conventional Commits + CHANGELOG generator comparison (release-please, changesets, git-cliff, towncrier). |
| [dotenvx](dotenvx/) | `dotenvx` | dotenvx reference for existing adoption or explicit user choice (encryption, multi-env, CI). |
| [bazel-build-cache](bazel-build-cache/) | `bazel-build-cache` | When Bazel pays off (artifacts crossing languages, multi-minute CI builds, shared cache) and how to cache it — Bzlmod on Bazel 9, a GitHub Actions cache that actually updates, a hygiene check, cache-miss diagnosis. |
| [justfile](justfile/) | `justfile` | `just` command runner reference with GitHub Actions examples. |
| [nix-setup](nix-setup/) | `nix-setup` | Requested or existing Nix environments — flakes, per-language templates, direnv, CI; devbox only when already adopted or explicitly selected. |
| [disk-cleanup](disk-cleanup/) | `disk-cleanup` | Bounded disk survey, inactive project caches, pushed worktrees and merged local branches, Nix GC/optimisation, and obsolete tool-version cleanup. |
| [upstream-fix-and-pin](upstream-fix-and-pin/) | `upstream-fix-and-pin` | Upstream PR + temporary git-ref pin workflow — branch HEAD SHA → merge SHA, `link:` fallback, pnpm v10 build script gating. |
| [oss-maintainer](oss-maintainer/) | `oss-maintainer` | Write and review READMEs, contribution guides, changelogs, and release pages, and check a repository against the OSS release policy. |
| [npm-release](npm-release/) | `npm-release` | Manual first publish, `npm trust` for OIDC Trusted Publishing, then tag-triggered npm publishes with protected `v*` tags. |
| [oss-maintainer-review](oss-maintainer-review/) | `oss-maintainer-review` | Review incoming PRs for CI, dependency, and client execution risks before testing contributor code. |
| [maintainer-persona](maintainer-persona/) | `maintainer-persona` | Measure a target repo's maintainers into an editable persona file, branch by OSS first-time / returning / internal team, draft in Japanese then translate and slop-check against their own PRs, gate the send. |
| [utels-project-bootstrap](utels-project-bootstrap/) | `utels-project-bootstrap` | One-shot helper for registering a utels.dev project and writing the returned ingest token into a Worker secret through cf. |

### Kubernetes

| Skill | Install path | Description |
| --- | --- | --- |
| [k8s-crd-from-typed-schema](k8s-crd-from-typed-schema/) | `k8s-crd-from-typed-schema` | Generate Kubernetes CRDs from a typed schema source (zod / TypeBox / Valibot / json-schema) — Structural Schema dialect, /status subresource trap, metadata-prohibition rule. |

### DevOps

| Skill | Install path | Description |
| --- | --- | --- |
| [opentelemetry](opentelemetry/) | `opentelemetry` | Platform-agnostic OTel reference — signal selection, span design, context propagation, sampling, OTLP exporter config. |
| [otel-node](otel-node/) | `otel-node` | Node.js OTel setup — SDK init, auto-instrumentation, and the esbuild ESM silent-failure gotcha. |
| [gh-fix-ci](gh-fix-ci/) | `gh-fix-ci` | Debug and fix failing GitHub Actions PR checks via `gh`. |
| [flaker-storage-cache-on-ci](flaker-storage-cache-on-ci/) | `flaker-storage-cache-on-ci` | Persist flaker's DuckDB storage across GitHub Actions via `actions/cache@v6` with sliding key. |
| [cloudflare-workers-cd-rollback](cloudflare-workers-cd-rollback/) | `cloudflare-workers-cd-rollback` | GitHub Actions CD for a Cloudflare Worker with auto-rollback on smoke failure. |

### Process / Meta

| Skill | Install path | Description |
| --- | --- | --- |
| [publish-agent-skill](publish-agent-skill/) | `publish-agent-skill` | Publish and update portable skills through Claude Code marketplaces, APM and the skills CLI; verify discovery, installed resources and consumer updates. |
| [multi-agent-orchestration](multi-agent-orchestration/) | `multi-agent-orchestration` | Decide whether to spawn agents and which topology to use — single-agent default, independently verifiable work, DAG + verifier. |
| [empirical-prompt-tuning](empirical-prompt-tuning/) | `empirical-prompt-tuning` | Iteratively evaluate and improve agent-facing text instructions using unbiased subagent executors. |
| [task-based-eval](task-based-eval/) | `task-based-eval` | Measure goal achievement from fresh agents using tools, documents, interfaces or workflows; organize task definitions under `evals/<task-name>/` and improve from observable evidence. |
| [rex-control](rex-control/) | `rex-control` | Run commands in reusable Rex side panes, switch commands and capture output from an agent session. |
| [repo-retrospective](repo-retrospective/) | `repo-retrospective` | A repository's history as data: decision points from git, KPI history recorded or re-measured at past commits, and a data contract so dashboards stay disposable views. |
| [retrospective-codify](retrospective-codify/) | `retrospective-codify` | Convert trial-and-error lessons into the highest enforcing level — structure, types, ast-grep rules, tests, then skills / CLAUDE.md rules. |
| [blast-radius](blast-radius/) | `blast-radius` | Find what a small-looking change breaks outside its diff and prove the one fact it is safe because of by running real code. |
| [mizchi-mode](mizchi-mode/) | `mizchi-mode` | Opt-in careful mode: strict TDD, questions before acting on unclear instructions, and an approved plan before file changes. Pin it per repository from CLAUDE.md. |
| [mizchi-skill](mizchi-skill/) | `mizchi-skill` | One installed router for this catalog: finds the skill that fits the task and loads it on demand, so the rest need not be installed. |
| [skill-selector](skill-selector/) | `skill-selector` | Decide which skills to add to a project — Phase 1 picks from a curated catalog (Phase 2 escalates to `skill-finder`). |
| [skill-finder](skill-finder/) | `skill-finder` | Cross-source skill discovery (Anthropic official → claude-skill-registry → VoltAgent → ComposioHQ → Superpowers → GitHub topic) with a mandatory waxa eval gate before adoption. |
| [waxa-eval](waxa-eval/) | `waxa-eval` | Operating manual for the `waxa` CLI — scenario authoring, grader selection, ledger schema, the four-stage iteration pattern, convergence rules. |
| [extract-glossary](extract-glossary/) | `extract-glossary` | Extract domain-specific terms, repository implementation maps, and onboarding Mermaid diagrams from one or more repos / GitHub orgs. |
| [optimizing-descriptions](optimizing-descriptions/) | `optimizing-descriptions` | Audit and rewrite SKILL.md `description` fields per the agentskills.io optimizing-descriptions framework. |
| [mizchi-blog-style](mizchi-blog-style/) | `mizchi-blog-style` | Style guide and AI-smell detection for blog posts published as mizchi (zenn / dev.to). |
| [tech-article-reproducibility](tech-article-reproducibility/) | `tech-article-reproducibility` | Simulate a first-time reader reproducing a technical article and list missing information. |

## Tools

### Freshness review

The [2026-11-16 skill freshness audit](docs/skill-freshness-audit-2026-11-16.md)
inventories all 76 maintained entrypoints, separates confirmed stale guidance
from version-specific examples needing revalidation, and prioritizes update
detection. The [upstream watchlist](docs/skill-upstream-watchlist.json) records
sources and validation gates for fifteen groups affecting 38 skills. The [daily freshness check](docs/skill-freshness.md) fetches current upstream evidence,
compares declared topics with jev-lint and fails on unreviewed upstream drift.
It reports candidates without rewriting skills or accepting a baseline automatically.
Run `just --justfile skill-freshness.justfile check`.
[PR semantic review](docs/skill-review-ci.md) checks changed entrypoints and their
English/Japanese pairs using trusted tooling. Maintained Node examples use Node 24+.

### Markdown links

```sh
pnpm links:install
just --justfile markdown-links.justfile check
just --justfile markdown-links.justfile online
```

Pinned lychee checks local files and heading fragments on every Markdown PR.
External URL status checks run manually and weekly. See
[scope, reports, and configuration](docs/markdown-links.md).

### Skill consistency checks

The repository uses pinned `jev-lint` tooling and the upstream `jev-lint` skill.
Custom rules check description/body agreement, conflicting instructions and
terminology across all maintained skill entrypoints. English/Japanese pairs also
receive explicit translation and activation-condition comparisons.

```sh
pnpm install --frozen-lockfile
apm install --frozen
just --justfile skill-lint.justfile plan
just --justfile skill-lint.justfile check
just --justfile skill-lint.justfile translations
```

Live checks read `TYPESAFE_API_KEY` from the environment. CI tests source selection
and replays calibrated rule fixtures without making API requests. See the
[configuration and workflow](.jev-lint/README.md) and [initial audit](.jev-lint/AUDIT.md).

### `waxa` — skill evaluation CLI

Lives at [`tools/waxa/`](tools/waxa/) and is published as [`@mizchi/waxa`](https://www.npmjs.com/package/@mizchi/waxa). Used by the `waxa-eval` skill, and forms the adoption gate of `skill-finder`.

Run via `npx` (no global install needed):

```sh
npx @mizchi/waxa <eval.yaml>
```

`npx` caches the package after the first run, so subsequent invocations are fast. Pin a version with `npx @mizchi/waxa@0.4.0` when reproducibility matters. The previously published 0.1.x cannot start `claude` under Node and returns empty outputs in 0 ms.

Alternatives:

```sh
# install globally (when calling waxa frequently)
npm i -g @mizchi/waxa

# run from source (Node 24 runs the TypeScript directly)
git clone https://github.com/mizchi/skills.git
cd skills/tools/waxa
pnpm install
node src/cli.ts ../../path/to/eval.yaml
```

Requirements: `claude` CLI on `PATH` and authenticated (OAuth login or `ANTHROPIC_API_KEY`).

Quick reference:

```sh
npx @mizchi/waxa init [--skill <name>] [--force]                   # scaffold <skill>/evals/ (skill-local)
npx @mizchi/waxa <skill>/evals/eval.yaml                           # single run
npx @mizchi/waxa <skill>/evals/eval.yaml --baseline                # with_skill vs without_skill + delta
npx @mizchi/waxa iterate <skill>/evals/eval.yaml [--max N]         # iteration loop with ledger
npx @mizchi/waxa compare <skill>/evals/eval.yaml --models <m1>,<m2>            # multi-model comparison
npx @mizchi/waxa variant <skill>/evals/eval.yaml --base <skill-a> --candidate <skill-b>  # A/B
```

From 0.2.0 evals live at `<skill>/evals/` (skill-local layout, agentskills.io-aligned). Workspace outputs go to `<workspace-root>/results/<skill>/iteration-N/`. The npm package bundles `references/empirical-prompt-tuning.md` (the methodology document), so iter / convergence semantics ship with the CLI.

Full reference: [`tools/waxa/README.md`](tools/waxa/README.md).

## Recommended starter set

If you are setting up a new project that will produce or consume skills, this combination covers selection, discovery, and iteration:

```yaml
# apm.yml
targets:
  - claude
dependencies:
  apm:
    - mizchi/skills/apm-usage          # APM manifest reference
    - mizchi/skills/skill-selector        # Phase 1: pick from curated catalog
    - mizchi/skills/skill-finder          # Phase 2: cross-source discovery + waxa eval gate
    - mizchi/skills/waxa-eval             # waxa CLI operating manual
    - mizchi/skills/empirical-prompt-tuning  # methodology / Iter 0 / [critical]-tag checklist
```

Then:

```sh
apm install                                # installs the skills under .claude/skills/
npx @mizchi/waxa --help                    # cache the waxa CLI on first call
# (or `npm i -g @mizchi/waxa` if you call waxa often enough that startup matters)
```

The skill-selection / discovery / evaluation flow then proceeds as: `skill-selector` (catalog pre-flight) → if no fit, `skill-finder` (Tier 1-4 sweep) → adoption gated by `waxa-eval` running `waxa iterate` against a `evals/<skill>/` directory you author. `empirical-prompt-tuning` covers what `waxa` cannot reach (the Iter 0 description / body consistency check, `tool_uses`-based skill self-containment diagnosis, and the `[critical]`-tagged requirements checklist that gives binary success judgment).

## Language

All `SKILL.md` files are written in English. Skills that were originally written in Japanese preserve the original as `SKILL-ja.md` alongside the English version. `mizchi-blog-style` is the single exception and stays Japanese-only because the skill itself is about Japanese blog writing style.

## Upstream skills (not in this repo)

These are maintained in their own repositories and installed separately:

- [mizchi/flaker](https://github.com/mizchi/flaker) — `flaker-setup`
- [mizchi/tui.mbt](https://github.com/mizchi/tui.mbt) — `tuimbt-practice`
- [moonbitlang/moonbit-agent-guide](https://github.com/moonbitlang/moonbit-agent-guide) — `moonbit-agent-guide`, `moonbit-refactoring`, `moonbit-c-binding`
- [ast-grep/agent-skill](https://github.com/ast-grep/agent-skill) — `ast-grep`

## License

Each skill may carry its own license (see `LICENSE.txt` inside the skill directory). Skills without an explicit license default to MIT at the repository owner's discretion.
