---
name: devenv
description: Manage ghq checkouts, Git worktrees, mise or Nix environments, reproducible setup and CI, environment schemas with Varlock, or encrypted dotenv files with SOPS and age. Use for updating installed external agent skills, Git hooks, Claude Code and Codex hooks, agent permissions, or sandboxing.
---

# Development Environments

## GitHub checkouts

Manage GitHub repositories with ghq. Reuse an existing checkout or use `ghq get` to clone under `<ghq root>/github.com/<owner>/<repo>`. See [the checkout workflow](references/toolchains.md#github-checkouts-with-ghq).

For isolated work, reuse a checkout for the target branch when available. Put new linked worktrees under the primary checkout's `.worktrees/<task>` and verify the `/.worktrees/` rule in Git's repository-local `info/exclude` before creating them. See [the worktree policy](references/worktrees.md) for choosing the base, setting up the project, and cleaning up.

## Toolchains

- Use a repository-root `mise.toml` as the default for ordinary development environments. Keep the project's existing runtime, package manager, and task runner during unrelated work.
- Use Nix when native libraries, compilers, and platform dependencies need to be resolved together. Reuse an existing Nix shell when it already covers the task.
- In a third-party checkout, put machine-specific compatibility overrides in `mise.local.toml`. Add `/mise.local.toml` to Git's repository-local `info/exclude` before creating or using it.

Read [the toolchain setup guide](references/toolchains.md) for choosing an approach, preparing the exclude rule, and checking the actual tool and project command.

## Project setup and CI

Keep dependency installation and verification reproducible from a fresh checkout. Reuse the project's task runner, install from its lockfile, and run the same check locally and in CI. Isolate ports and mutable service state when worktrees run concurrently. See [the project setup guide](references/project-setup.md).

## Updating external agent skills

1. Inventory the requested scope from both package records and live installs. Review the manifests, lockfiles, and plugin sources, then scan the skill directories that the enabled agents actually read. Include directly copied skills such as `vlmkit`, resolve symlinks to find shared copies, and account for separate copies used by other agents.
2. Identify each installed skill's upstream, package path, installer, and ref. Follow the existing update channel. Use the latest stable release for an unpinned release install and the configured branch head for a branch install. Preserve explicit pins unless the request includes changing them. Compare the actual installed files with the candidate upstream tree, including linked workflows, references, and scripts. Report copies whose source cannot be verified as skipped.
3. Use the existing installer where it can preserve scope, paths, and provenance. For a direct copy, stage the upstream package and retain a rollback copy before replacing it. Preserve local edits, agent links, and unrelated lock entries. If a tool shares a lockfile across scopes, check that lockfile even when updating a staging directory.
4. Treat a skill as current once its files and referenced resources match the selected upstream package at every effective location. Reconcile each applicable lock entry with the installed revision. Use the agent or installer's listing or read-only check when available. Report the version or commit, the locations checked, which skills were already current, and any unresolved skips.

## Git hooks, agent hooks, and sandboxing

Use Git hooks for quick checks on staged content, commit messages, and outgoing refs. Use Claude Code or Codex hooks for narrow checks and feedback at the tool boundary. Enforce filesystem and network restrictions in the sandbox, and enforce required merge checks and remote write permissions on the server. See [where to put each check and how to verify it](references/agent-guardrails.md).

## Environment variables and secrets

Consider Varlock when a project needs a checked-in contract for environment variables, startup validation, or declarative lookups from its existing secret store. Read [the Varlock guide](references/varlock.md) for a minimal setup and the boundaries of its redaction and credential proxy.

Use SOPS with age when a project wants encrypted secrets versioned in Git and accepts managing age identities for developers and CI. Keep the project's existing secret backend and runtime interface when they already meet the request.

Read [the SOPS runbook](references/sops.md) for the binary dotenv workflow, CI cutover, and key rotation. The command examples were verified with SOPS 3.13.3 and age 1.3.2.

1. Identify the files that contain plaintext and the commands or jobs that read or write them. Preserve the filename and parsing behavior the application expects.
2. Pick a specific `.sops.yaml` creation rule. Use the binary store when byte-for-byte dotenv round trips matter. Use separate age identities for developers and CI when both need access.
3. Verify a round trip before removing the plaintext path from Git's index. Keep a local ignored plaintext file if existing tools require it. Check a fresh checkout and a failed decrypt using a fixture.
4. For a CI cutover, verify decryption with the CI identity and exercise the job's normal entry point with a fixture. Arrange secret registration before enabling the new workflow.
5. If plaintext was committed before the migration, treat rotation of those credentials as a separate operation. A new encrypted commit leaves the old Git objects intact.

Keep private age identities and plaintext out of the index, logs, and command-line arguments. Use fixture values in examples and tests. A macOS Keychain entry for an application token can serve local clients independently of the repository's CI identity.
