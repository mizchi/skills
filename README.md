# mizchi/skills

A personal collection of agent skills maintained by [@mizchi](https://github.com/mizchi), distributed via [APM](https://github.com/microsoft/apm) (Agent Package Manager).

Skills use the [Agent Skills](https://agentskills.io/specification) format. For skills named `*-practice`, the repository directory drops the suffix and the skill's frontmatter keeps it.

## Install

Install an individual skill (global / user scope):

```sh
apm install -g mizchi/skills/<install-path>
```

Or add to a project's `apm.yml`:

```yaml
dependencies:
  apm:
    - mizchi/skills/<install-path>
```

Pin to a tag:

```sh
apm install -g mizchi/skills/<install-path>#v0.1.0
```

Use the **Install path** column for APM and the **Skill** column for name-based
selection. Each skill's README shows a `npx skills add` command (the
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

## Adapting this collection to your setup

If you only need a skill such as `e2e` or `lean`, install it from the upstream collection as shown above. To customize a skill, copy its entire directory so its relative references, scripts, and examples travel with it. Start with its `SKILL.md`, then edit any files it points to that assume a different setup.

| If you use… | What to review or change |
| --- | --- |
| The skill selector | In the [curated catalog](skills/references/catalog.md), replace mizchi's default picks and priority tiers with your team's. In the [selection guide](skills/references/selector.md), adjust the project signals and tool preferences. Declare the resulting dependencies in your project's `apm.yml`. |
| The on-demand router | Set `MIZCHI_SKILLS_DIR` to the absolute path of your checkout. The [fetch script](mizchi-skill/scripts/fetch_skill.sh) checks installed skills first, so it may load an installed copy before the checkout. Update the [router's instructions](mizchi-skill/SKILL.md) if it should suggest installation from your fork. |
| The personal workflows | Skip [chezmoi management](chezmoi-management/SKILL.md) unless you adapt its dotfiles remote, source paths, hooks, and split between chezmoi, Home Manager, and APM. Use [blog style](mizchi-blog-style/SKILL.md) only if you want mizchi's voice, or replace the writing samples and rubric with your own. Opt in to [mizchi-mode](mizchi-mode/SKILL.md) through your own `AGENTS.md` or `CLAUDE.md` if you want its development rules. |
| Local maintenance | In [disk cleanup](disk-cleanup/SKILL.md), adapt the macOS cache paths and `~/ghq` to your OS and checkout layout. Review the survey output before applying any cleanup. |
| The OSS starter projects | In the [Node.js](oss-maintainer/assets/example-project/) or [Rust](oss-maintainer/assets/example-rust-project/) template, set package or crate names and repository metadata, and replace the scopes and owners eligible for automerge in `renovate.json`. Review `cliff.toml` if your maintainers differ from the GitHub repository owner. Before enabling publishing, configure npm or crates.io Trusted Publishing for your own repository and match the workflow and any environment configured there. |

### If you maintain a fork

1. Update the install commands in this README and the author and metadata in [the root `apm.yml`](apm.yml). Rewrite the fork's [maintainer instructions](AGENTS.md) for your own agent paths, local skill sync, and tool defaults. Keep dependencies on upstream projects you still use.
2. Replace `mizchi/skills` where it identifies this collection in the [curated catalog](skills/references/catalog.md), the [README generator](scripts/gen-skill-readme.rb), and the [router catalog generator](mizchi-skill/scripts/gen_catalog.py) and [its tests](mizchi-skill/scripts/test_catalog.py). If you distribute the router to users who won't set `MIZCHI_SKILLS_DIR`, also change the fallback clone URL and give the fork a distinct cache directory in [`fetch_skill.sh`](mizchi-skill/scripts/fetch_skill.sh).
3. Regenerate the per-skill READMEs and the router catalog from their sources. Run the checks below from your fork's root.

```sh
pkf run gen:readme
python3 mizchi-skill/scripts/gen_catalog.py
pkf run test
pkf run check:readme
```

If you enable the fork's [automation](.github/workflows/), configure your own credentials for the jobs you keep. In particular, change the npm package and publisher setup before enabling the [waxa release workflow](.github/workflows/waxa-release.yml).

## Skills

### Frontend

| Skill | Install path | Description |
| --- | --- | --- |
| [frontend](frontend/) | `frontend` | Initial and weekly frontend reviews, CI, TypeScript hygiene, dependencies, testing, security, state and rendering performance. |

The weekly guide includes bundled performance and security review instructions.

### Security

| Skill | Install path | Description |
| --- | --- | --- |
| [security](security/) | `security` | Audit and update Node.js dependencies, triage reachable advisories, and review frontend security. |

### Node.js

| Skill | Install path | Description |
| --- | --- | --- |
| [nodejs](nodejs/) | `nodejs` | Set up pnpm 12, Vite+, and tsrs, publish npm packages with OIDC, or use Node.js with sqlite-vec. |

### AWS

| Skill | Install path | Description |
| --- | --- | --- |
| [aws-practice](aws/) | `aws` | ECS blue/green deployments and Service Connect IPv6, GitHub OIDC roles, Bedrock permissions, and aws-vault MFA. |

### Cloudflare

| Skill | Install path | Description |
| --- | --- | --- |
| [cloudflare](cloudflare/) | `cloudflare` | Build Void apps, deploy Workers with cf, configure Access and CI rollback, and work with D1 and telemetry. [Void 日本語ガイド](cloudflare/references/void/guide-ja.md) |

### SQL

| Skill | Install path | Description |
| --- | --- | --- |
| [database](database/) | `database` | SQL catalog lint, SQLite/D1 query plans and index coverage, N+1 review, and SQL injection screening. |
| [data-science](data-science/) | `data-science` | Design analytics schemas, evolve Iceberg tables, and analyze hostname traffic with Cloudflare R2 and Basin SQL. |

### Languages

| Skill | Install path | Description |
| --- | --- | --- |
| [moonbit](moonbit/) | `moonbit` | Write and upgrade MoonBit code, test Wasm and native targets, and bind JavaScript APIs with `extern "js"`. |
| [gleam-practice](gleam/) | `gleam` | Build and review Gleam projects on the Erlang target (Wisp + Mist, OTP, just, CI). |
| [ocaml](ocaml/) | `ocaml` | Develop and test OCaml with opam, Dune, Cram, QCheck, Eio, and Wasm_of_ocaml. |
| [oxcaml](oxcaml/) | `oxcaml` | Use OxCaml modes, unboxed layouts, allocation checks, SIMD, probes, and domain-safe sharing. |
| [lean](lean/) | `lean` | Develop Lean 4 proofs and libraries, maintain Elan and Lake pins, and audit theorem dependencies. |
| [rust](rust/) | `rust` | Maintain Cargo workspaces, pin toolchains, and run checks and crate benchmarks. |
| [python](python/) | `python` | Maintain Python CLI helpers and test their output and exit behavior. |

### Graphics / GPU

| Skill | Install path | Description |
| --- | --- | --- |
| [metal-practice](metal/) | `metal` | Apple Metal rendering and compute — MetalKit, shader ABI, resource synchronization, Metal 4, GPU validation and profiling. |

### Performance

| Skill | Install path | Description |
| --- | --- | --- |
| [performance](performance/) | `performance` | Benchmark commands with hyperfine 2.x and review bundle size and Core Web Vitals. |

### Testing / Browser

| Skill | Install path | Description |
| --- | --- | --- |
| [e2e](e2e/) | `e2e` | Browser testing with Playwright Test and e2e.com, including agent goals, locator assertions, and replay caching. |

### AI / VLM

| Skill | Install path | Description |
| --- | --- | --- |
| [ai-models](ai-models/) | `ai-models` | Choose models and services for daily work, writing, cost-sensitive tasks, media, and game assets. Includes measured Jev image results. |

The [vlmkit repository](https://github.com/mizchi/vlmkit#install-agent-skills) distributes and maintains its own skill.

### Formal Methods

| Skill | Install path | Description |
| --- | --- | --- |
| [formal](formal/) | `formal` | Build formal checks from confirmed bug classes, verify what the model catches, and maintain alignment between specs, code, models, and CI. |

### Tooling / Infra

| Skill | Install path | Description |
| --- | --- | --- |
| [zed](zed/) | `zed` | Build Zed language extensions with Tree-sitter, native language servers, Markdown split previews and interactive browser views. |
| [chezmoi-management](chezmoi-management/) | `chezmoi-management` | mizchi's personal chezmoi dotfiles workflow (diff/apply, skill placement, APM vs chezmoi boundary). |
| [devenv](devenv/) | `devenv` | Manage ghq checkouts and worktrees, mise or Nix environments, external agent skill updates, SOPS secrets, and Claude Code and Codex hooks and sandboxes. |
| [bazel-build-cache](bazel-build-cache/) | `bazel-build-cache` | When Bazel pays off (artifacts crossing languages, multi-minute CI builds, shared cache) and how to cache it — Bzlmod on Bazel 9, a GitHub Actions cache that actually updates, a hygiene check, cache-miss diagnosis. |
| [justfile](justfile/) | `justfile` | `just` command runner reference with GitHub Actions examples. |
| [disk-cleanup](disk-cleanup/) | `disk-cleanup` | Bounded disk survey, inactive project caches, pushed worktrees and merged local branches, Nix GC/optimisation, and obsolete tool-version cleanup. |
| [oss-maintainer](oss-maintainer/) | `oss-maintainer` | Scaffold Node.js and Rust projects, set up OIDC releases to npm and crates.io, and maintain OSS documentation, changelogs, repository glossaries, and retrospectives. |
| [oss-maintainer-review](oss-maintainer-review/) | `oss-maintainer-review` | Review incoming PRs for CI, dependency, and client execution risks before testing contributor code. |
| [oss-maintainer-persona](oss-maintainer-persona/) | `oss-maintainer-persona` | Measure a target repo's maintainers into an editable persona file, branch by OSS first-time / returning / internal team, draft in Japanese then translate and slop-check against their own PRs, gate the send. |
| [tech-trend-watch](tech-trend-watch/) | `tech-trend-watch` | Assess stack health and migration candidates using State of JS/CSS, Technology Radar, and project evidence. |

### Infrastructure

| Skill | Install path | Description |
| --- | --- | --- |
| [infra](infra/) | `infra` | Generate Kubernetes CRDs from typed schemas and handle Structural Schema, status subresources, and metadata validation. |

### DevOps

| Skill | Install path | Description |
| --- | --- | --- |
| [otel](otel/) | `otel` | OpenTelemetry signal design, propagation and sampling, Node.js SDK initialization, and diagnosis of missing spans. |
| [github-develop](github-develop/) | `github-develop` | Diagnose failing PR checks, tune GitHub Actions, write ast-grep lint rules, and pin upstream fixes. |
| [agentic-dev](agentic-dev/) | `agentic-dev` | Run direct-push agent teams with verified dev-to-main batch promotion and optional outbox coordination over local files or SSH. |

### Writing

| Skill | Install path | Description |
| --- | --- | --- |
| [natural-writing](natural-writing/) | `natural-writing` | Draft and revise Japanese and English prose, and measure AI-like patterns with the AI Index. |

### Process / Meta

| Skill | Install path | Description |
| --- | --- | --- |
| [empirical-prompt-tuning](empirical-prompt-tuning/) | `empirical-prompt-tuning` | On request, run an empirical evaluation with fresh executors or check description and body agreement. |
| [task-based-eval](task-based-eval/) | `task-based-eval` | Measure goal achievement from fresh agents using tools, documents, interfaces or workflows; organize task definitions under `evals/<task-name>/` and improve from observable evidence. |
| [rex](rex/) | `rex` | Manage Rex sessions, tabs, and hosts, run commands in reusable panes, and use program status and keyboard shortcuts. |
| [refactoring](refactoring/) | `refactoring` | Trace the blast radius of a refactor or other code change and verify the behavior it depends on. |
| [nano-rewrite](nano-rewrite/) | `nano-rewrite` | Reimplement a bloated module or repository with a fresh author and frozen behavior checks, then measure size on the same scope. |
| [mizchi-mode](mizchi-mode/) | `mizchi-mode` | Opt-in careful mode: strict TDD, questions before acting on unclear instructions, and an approved plan before file changes. Pin it per repository from CLAUDE.md. |
| [mizchi-skill](mizchi-skill/) | `mizchi-skill` | One installed router for this catalog: finds the skill that fits the task and loads it on demand, so the rest need not be installed. |
| [skills](skills/) | `skills` | Choose from the curated catalog, evaluate external candidates, manage APM dependencies, audit skill descriptions, and verify publication through APM, Claude Code or the skills CLI. |
| [waxa-eval](waxa-eval/) | `waxa-eval` | Operating manual for the `waxa` CLI — scenario authoring, grader selection, ledger schema, the four-stage iteration pattern, convergence rules. |
| [mizchi-blog-style](mizchi-blog-style/) | `mizchi-blog-style` | Style, AI-tone review, and reproducibility checks for technical articles published as mizchi. |

Work in progress and reproducible experiments are listed in [_experiments](_experiments/README.md).
Archived guides are listed in [_deprecated](_deprecated/README.md).

## Tools

### Freshness review

The [2026-11-16 skill freshness audit](docs/skill-freshness-audit-2026-11-16.md)
inventories all 76 maintained entrypoints, separates confirmed stale guidance
from version-specific examples needing revalidation, and prioritizes update
detection. The [upstream watchlist](docs/skill-upstream-watchlist.json) records
sources and validation gates for 12 groups covering 20 skills. The [daily freshness check](docs/skill-freshness.md) fetches current upstream evidence,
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

Lives at [`tools/waxa/`](tools/waxa/) and is published as [`@mizchi/waxa`](https://www.npmjs.com/package/@mizchi/waxa). Used by the `waxa-eval` skill, and runs the [external discovery adoption gate](skills/references/finder.md).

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
    - mizchi/skills/skills                 # Selection, discovery, and APM
    - mizchi/skills/waxa-eval             # waxa CLI operating manual
    - mizchi/skills/empirical-prompt-tuning  # methodology / Iter 0 / [critical]-tag checklist
```

Then:

```sh
apm install                                # installs the skills under .claude/skills/
npx @mizchi/waxa --help                    # cache the waxa CLI on first call
# (or `npm i -g @mizchi/waxa` if you call waxa often enough that startup matters)
```

The skill-selection / discovery / evaluation flow then proceeds as: [selection](skills/references/selector.md) (catalog pre-flight) → if no fit, [discovery](skills/references/finder.md) (Tier 1–4 sweep) → adoption gated by `waxa-eval` running `waxa iterate` against a `evals/<skill>/` directory you author. `empirical-prompt-tuning` covers what `waxa` cannot reach (the Iter 0 description / body consistency check, `tool_uses`-based skill self-containment diagnosis, and the `[critical]`-tagged requirements checklist that gives binary success judgment).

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
