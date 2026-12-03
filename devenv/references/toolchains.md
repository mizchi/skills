# Development Toolchains

## GitHub checkouts with ghq

Use `ghq list -p -e github.com/OWNER/REPO` to find an existing checkout. If it is missing, use `ghq get https://github.com/OWNER/REPO` to clone it. The standard layout is `<ghq root>/github.com/<owner>/<repo>`, typically `~/ghq/github.com/<owner>/<repo>` on mizchi's machines. Use `ghq root` to resolve the configured root. [ghq documentation](https://github.com/x-motemen/ghq)

For additional checkouts of the same repository, follow [the worktree policy](worktrees.md).

## Choosing a toolchain

Start with the project's README, CI, runtime version files, and package-manager lockfiles. Record the supported versions and the command the project uses to build or test. Use those constraints to decide what belongs in the environment.

## Shared tools with mise

For a new shared setup, put the runtimes and CLI versions in the repository-root `mise.toml`. Match the project's declared versions and CI. Keep an existing package manager and task runner in charge of application dependencies and commands. Add only the tools the project needs. [mise configuration](https://mise.jdx.dev/configuration)

Run `mise install` after reviewing the configuration, then check a resolved version with `mise exec -- <tool> --version`. Run the project's normal build or smoke test through `mise exec --` so verification works without shell activation. Use `mise config` if the effective configuration differs from the project file.

## Complex dependencies with Nix

Use a Nix shell when a project needs a compatible set of native libraries, headers, compilers, or cross-compilation tools. Typical signals include `pkg-config` dependencies that differ by host or a build that needs a specific toolchain and SDK together. Reuse the repository's existing `devShells` or `shell.nix`. For a shared flake, keep its `flake.lock` with the shell definition and check the platforms the project supports. [Nix development shells](https://nix.dev/manual/nix/stable/command-ref/new-cli/nix3-develop.html) [Declarative `shell.nix`](https://nix.dev/tutorials/first-steps/declarative-shell)

Run the normal build or test via `nix develop --command` for a flake, or inside the existing `nix-shell`. Give Nix and mise distinct responsibilities if the project uses both. For example, let Nix provide the native libraries and mise provide a runtime only when the project's tooling expects that split.

## Compatibility overrides in a third-party checkout

Keep upstream's tracked configuration intact for machine-specific adjustments. In the directory containing the project's shared mise configuration, use `mise.local.toml` for only the versions or paths needed on this machine. The example below assumes a repository-root config. For a subproject, use the corresponding repository-relative exclude pattern. [mise local settings](https://mise.jdx.dev/faq.html)

Add the exclude rule from the repository before writing the override.

```sh
(
  set -eu
  cd "$(git rev-parse --show-toplevel)"
  if git ls-files --error-unmatch -- mise.local.toml >/dev/null 2>&1; then
    printf '%s\n' 'mise.local.toml is tracked. Choose a separate local override path.' >&2
    exit 1
  fi
  exclude_file=$(git rev-parse --git-path info/exclude)
  mkdir -p "$(dirname "$exclude_file")"
  if ! grep -Fqx '/mise.local.toml' "$exclude_file" 2>/dev/null; then
    printf '\n/mise.local.toml\n' >> "$exclude_file"
  fi
  git check-ignore -q -- mise.local.toml
  git check-ignore -v -- mise.local.toml
)
```

`git rev-parse --git-path` locates the Git metadata in linked worktrees too. The exclude rule applies to that local repository's worktrees. If an upstream rule prevents the exclusion, inspect `git check-ignore -v` and resolve the conflict before using the override. Git excludes apply to untracked paths. [Git ignore rules](https://git-scm.com/docs/gitignore) [Git path resolution](https://git-scm.com/docs/git-rev-parse)

Then edit `mise.local.toml` directly so the write is scoped to that file. Review the upstream config, tasks, and hooks before running commands that trust or execute them. Check `mise config`, the actual tool version, and the project's normal command. Review `git status --short` before preparing a patch for upstream. [mise configuration trust](https://mise.jdx.dev/security.html#configuration-trust)
