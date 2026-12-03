# Git Worktrees

Use the ghq checkout as the primary checkout. Put new linked worktrees in `.worktrees/<task>` within it, with a single directory name per task. For example, branch `fix/login-timeout` can live at `~/ghq/github.com/OWNER/REPO/.worktrees/fix-login-timeout`. Keep `.git/worktrees/` for Git's own registration, HEAD, and index files. Use `ghq list` to find the primary checkout and `git worktree list --porcelain` to find its linked worktrees. [Git worktree documentation](https://git-scm.com/docs/git-worktree)

## Reuse or create

1. Check the current checkout and the registered worktrees before creating one. Continue in the worktree already assigned to the task, including one provided by an agent host. Reuse the checkout for an explicitly requested branch or PR when it is already present.
2. Create an isolated worktree when requested, when concurrent work needs its own checkout, or when unrelated changes in the current checkout would interfere. An ordinary edit can use the current checkout when it is suitable.
3. Use the requested base for new work. Otherwise resolve the default branch of the relevant remote, usually `origin/HEAD`. For an existing branch or PR, use its actual head. For a read-only check of a specific commit, a detached worktree is fine.
4. Check for branch and path collisions. Use one worktree per checked-out branch. Use a descriptive task directory that stays one path component even when the branch name contains a slash.

Use plain `git worktree` for new checkouts under this convention. Add `/.worktrees/` to the repository-local exclude file and check the directory pattern with its trailing slash before writing the checkout. Use the primary checkout as the working directory for this example. If the remote default branch is unresolved, determine the intended base before creating the worktree. If Git cannot create the requested isolation, report the failure before changing files in another checkout. [Git ignore rules](https://git-scm.com/docs/gitignore)

```sh
(
  set -eu
  cd "$(git rev-parse --show-toplevel)"
  branch=fix/login-timeout
  path=.worktrees/fix-login-timeout
  base=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD)
  test -z "$(git ls-files -- .worktrees)"
  test ! -L .worktrees
  test ! -e "$path"
  test ! -L "$path"
  exclude_file=$(git rev-parse --git-path info/exclude)
  mkdir -p "$(dirname "$exclude_file")"
  if ! grep -Fqx '/.worktrees/' "$exclude_file" 2>/dev/null; then
    printf '\n/.worktrees/\n' >> "$exclude_file"
  fi
  git check-ignore -q -- .worktrees/
  git worktree add -b "$branch" "$path" "$base"
  git -C "$path" status --short --branch
)
```

## Set up and verify

Run commands from the selected worktree. Use the project's established dependency setup and test command, using mise or Nix as appropriate. Provision any required local configuration and secrets through the project's existing workflow. Git shares the exclude rule across worktrees, while checkout files such as `mise.local.toml` and `.env.production` need to be available where the project expects them. Check the working path, branch, and initial commit. Run a focused baseline where it helps separate existing failures from the task's changes.

When multiple worktrees run services at once, follow the [concurrent-run setup](project-setup.md#isolate-concurrent-worktree-runs).

## Finish and clean up

Report the worktree path and branch with the result so another session can resume there. When cleanup is authorized, inspect tracked, untracked, and ignored files and verify that work to keep has a durable copy. Run `git worktree remove -- <path>` from the primary checkout and retain the branch by default. Use `git worktree list` to verify removal. An approved relocation uses `git worktree move`, which updates Git's registration. [Git worktree lifecycle](https://git-scm.com/docs/git-worktree)

The reuse and ignore checks are informed by [Superpowers' worktree guide](https://github.com/obra/superpowers/blob/main/skills/using-git-worktrees/SKILL.md).
