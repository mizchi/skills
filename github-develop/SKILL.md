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

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

When fixing CI, this includes `continue-on-error: true`, `if: false`, removing a job, step or required check, `ast-grep test -U` or `--update-all` without review, and rerunning until a flaky check passes. Report a flaky check as flaky.
