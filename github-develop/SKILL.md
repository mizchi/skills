---
name: github-develop
description: Use when GitHub Actions pull request checks fail, a workflow is slow or flaky, or a dependency needs an upstream GitHub fix and a temporary commit pin while waiting for merge or release.
---

# GitHub development

| Task | Guide |
| --- | --- |
| Diagnose a failed GitHub Actions check and prepare a focused fix | [Fix failing CI](references/fix-ci.md) |
| Improve cache behavior, parallelism, Playwright or Vitest sharding, or artifact handling | [Tune GitHub Actions](references/tune-ci.md) |
| Fix a dependency upstream and keep the consumer moving with an exact commit pin | [Fix upstream and pin](references/fix-and-pin.md) |

The CI guide uses the bundled `scripts/inspect_pr_checks.py` helper. Run it from the skill directory or pass its absolute path.

For stacked pull requests and dependent branches, use `gh-stack` from the GitHub CLI extension.
