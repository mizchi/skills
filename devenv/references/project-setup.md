# Reproducible Project Setup

Apply this guide when setting up a repository, changing its bootstrap or check commands, or investigating a difference between local and CI runs. Use the repository's current toolchain and task runner.

## Make the first run repeatable

1. Start from the repository root. Each setup guide should identify the supported platform prerequisites, the dependency install command, any local config or service needed, and one short check that exercises the result.
2. Read version constraints from the repository and resolve tools through its existing environment. When the same version is declared in several places, check they agree, such as pnpm in `mise.toml` and `package.json#packageManager`. Run the setup in a fresh checkout or a disposable worktree when verifying a setup change. [Toolchain setup](toolchains.md)
3. Install from the tracked lockfile with the project's locked mode. For pnpm, use `pnpm install --frozen-lockfile`. Treat a mismatch as evidence to compare the manifest, package-manager version, and lockfile. Regenerate the lockfile as part of an intended dependency change, then rerun the frozen install. [pnpm install](https://pnpm.io/cli/install)
4. Use the project's existing setup task and keep it safe to rerun. Keep persistent local data and credentials intact. For a first-run check, use fixtures or a dedicated local test service for operations that write data. Compare `git status --short` before and after to catch incidental changes to tracked configuration.

## Keep local and CI checks aligned

Use the same repository-owned entry point in the local shell and CI where the OS and job scope allow it. Keep documented project checks in the existing `justfile`, `Taskfile.pkl`, package scripts, or equivalent. Use the workflow for provisioning the runner, selecting the platform or test matrix, and passing job-specific inputs. If mise provisions the tools, check what the task actually resolves with `mise exec -- <tool> --version`. [mise in CI](https://mise.jdx.dev/continuous-integration.html)

When a check passes locally and fails in CI, reproduce the failing entry point in a fresh checkout. Compare the commit, working directory, resolved versions, lockfile install, platform, and required environment variable names. Use the project's configuration and CI logs for evidence. A clean checkout should be able to run the check with the documented setup.

For local configuration, keep shared defaults and sample values in the repository and provide real credentials through the existing secret workflow. Prefer an existing example or configuration schema for documenting required names. [SOPS runbook](sops.md)

## Isolate concurrent worktree runs

Assign distinct host ports to concurrent dev servers and use a separate test database, schema, or data directory for changes that can write state. Check that the app and tests target that instance before running migrations or reset commands.

If the project uses Docker Compose, use a project name unique to the repository and worktree, for example `docker compose -p project-login-fix up -d`. Configure distinct published host ports separately. Check explicit volume names and external volumes before running destructive tests, since those can still share data. [Compose project names](https://docs.docker.com/compose/how-tos/project-name/) [Compose volumes](https://docs.docker.com/reference/compose-file/volumes/)
