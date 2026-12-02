---
name: github-develop
description: Write and test ast-grep lint rules, diagnose failing or slow GitHub Actions workflows, or fix a dependency upstream and temporarily pin its commit while waiting for a merge or release.
---

# GitHub development

| Task | Guide |
| --- | --- |
| Diagnose a failed GitHub Actions check and prepare a focused fix | [Fix failing CI](references/fix-ci.md) |
| Improve cache behavior, parallelism, Playwright or Vitest sharding, or artifact handling | [Tune GitHub Actions](references/tune-ci.md) |
| Write, test, and run project-specific ast-grep rules | [ast-grep](references/ast-grep/guide.md) · [日本語](references/ast-grep/guide-ja.md) |
| Fix a dependency upstream and keep the consumer moving with an exact commit pin | [Fix upstream and pin](references/fix-and-pin.md) |

The CI guide uses the bundled `scripts/inspect_pr_checks.py` helper. Run it from the skill directory or pass its absolute path.

For stacked pull requests and dependent branches, use `gh-stack` from the GitHub CLI extension.
