# Git Hooks, Agent Hooks, and Sandboxes

Use the shell sandbox for routine edits, builds, and tests in a trusted checkout. Give a command the smallest additional path or network scope it needs. For unfamiliar repositories, install scripts, or plugins, put the agent and its local subprocesses in a disposable container or VM before loading repo settings or running setup. [Claude Code sandboxing](https://code.claude.com/docs/en/sandboxing) · [Codex agent approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security)

## Choose where the check runs

| Need | Place the check here |
| --- | --- |
| Catch a plaintext secret or formatting error in the snapshot about to be committed | Git `pre-commit` checks staged contents and reports the offending path. |
| Check the commit message | Git `commit-msg` reads the message file passed by Git. |
| Catch an unexpected destination branch before a local push | Git `pre-push` uses the remote and ref updates supplied by Git. |
| Give the agent immediate feedback about a tool call | Claude Code or Codex `PreToolUse`, narrowed to the relevant tool. Use `PostToolUse` for feedback after the call. |
| Prevent access to a protected file, credential, or network destination | Shell sandbox and tool permissions. Scope credentials for each external tool or service. |
| Prevent unauthorized pushes or merges without passing tests | Server-side rules for protected refs and required CI checks. Run full builds and tests in CI or an explicit project task. |

For example, keeping a plaintext `.env.production` out of Git may need three controls. Deny agent reads where the plaintext is present, flag accidental staging with `pre-commit`, and enforce the repository's secret policy at the hosting boundary. GitHub push protection covers supported secret patterns. [SOPS runbook](sops.md) · [Git hooks](https://git-scm.com/docs/githooks) · [GitHub push protection](https://docs.github.com/en/code-security/concepts/secret-security/push-protection)

## Git hooks

Use the project's existing hook installer and task runner. Keep hooks as thin entry points to checked-in commands that can also be run directly. For `pre-commit`, prefer a quick check of the staged snapshot, such as `git diff --cached --check`. When a file is partly staged, a checker that reads the working-tree file can miss errors in the snapshot or flag edits outside it. For `pre-push`, use Git's input refs and object IDs for checks about what is being sent. The working tree or current branch can differ from the ref being pushed. [Git hook inputs](https://git-scm.com/docs/githooks)

Inspect the effective setting with `git config --show-origin --get core.hooksPath` and locate the directory with `git rev-parse --git-path hooks`. Use the repo's bootstrap to install hooks in a fresh checkout. In a linked worktree, inspect the effective hook path from that worktree before changing it. Client hooks run only when an operation takes a Git path that invokes them, and these three hooks can be bypassed with `--no-verify`. A GitHub API operation can skip local Git entirely. Use hosting rules and required checks for enforcement across clients. [Git hooks](https://git-scm.com/docs/githooks) · [GitHub rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)

Verify a hook in a disposable repo with one accepted and one rejected case. Include a partly staged file for a staged-content check and a push to a local bare repo for a destination check. On macOS with Git 2.50.1, a fixture accepted a clean staged snapshot with unstaged whitespace, rejected staged whitespace and an invalid proposed commit message, and rejected a marked destination ref while accepting another on the same local remote.

## Enforce access where the operation happens

| Protect | Where to enforce it |
| --- | --- |
| Other checkouts and personal data | Keep writes scoped to the current workspace and explicit temporary directories. Use a dedicated `.worktrees/<task>` for branch and file separation. Check what the sandbox does with the primary checkout and linked Git metadata. [Worktree policy](worktrees.md) |
| Plaintext dotenv, age identities, and cloud credentials | Deny reads explicitly. Workspace write limits can still leave host files readable. Check native file tools as well as shell commands, and launch without inherited secrets. Load secrets only into the process that needs them. [SOPS runbook](sops.md) |
| Network and external services | Start shell commands without network access or with an explicit domain allowlist. Apply separate permissions and scopes to agent web tools, MCP servers, and any host capabilities exposed to the session. |
| Push, deploy, or remote deletion | Use read-only credentials for normal development, protected branches, and narrowly scoped credentials in the job or session authorized to make the change. Service-side policy applies regardless of which client, script, or MCP tool makes the request. |

For a container or VM, mount only the checkout and any intentionally shared data. Keep the host home directory, Docker socket, SSH agent, and credential stores out of the environment unless the task requires a specific capability. Use an expendable checkout, a separate package cache, and disposable service state for untrusted code. Workspace controls still help keep allowed work predictable inside the environment.

## Configure the agent's permissions and hook sources

### Claude Code

Keep trusted user hooks in `~/.claude/settings.json`. For project configuration, `.claude/settings.json` is shared and `.claude/settings.local.json` is local. Review repo settings and hook executables before running `claude -p` or an Agent SDK job against an unfamiliar checkout. Settings-file hooks in those modes can run without the interactive trust prompt. Command hooks and local MCP servers run with the Claude Code process's access, outside its Bash sandbox. [Settings](https://code.claude.com/docs/en/settings) · [Hooks](https://code.claude.com/docs/en/hooks) · [Sandbox boundaries](https://code.claude.com/docs/en/sandboxing#what-runs-outside-the-sandbox)

For a trusted checkout, the following example keeps sandboxed Bash commands moving without routine prompts. Replace the absolute fixture path with the path to protect, and use `/sandbox` and `/permissions` to inspect the resolved settings. Sandbox path rules use `//` for absolute paths. `permissions.deny` also applies to native tool calls matched by the rule. [Sandbox settings](https://code.claude.com/docs/en/sandboxing) · [Permission rule syntax](https://code.claude.com/docs/en/permissions)

```json
{
  "permissions": {
    "deny": ["Read(//absolute/path/to/secret-fixture.txt)"]
  },
  "sandbox": {
    "enabled": true,
    "autoAllowBashIfSandboxed": true,
    "allowUnsandboxedCommands": false,
    "failIfUnavailable": true,
    "filesystem": {
      "denyRead": ["//absolute/path/to/secret-fixture.txt"]
    }
  }
}
```

Keep `excludedCommands` empty for a required shell boundary. When sandboxed commands need network access, configure the specific domain and verify the effective rule and approval behavior. [Claude Code sandbox settings](https://code.claude.com/docs/en/sandboxing)

### Codex

Keep trusted user hooks in `$CODEX_HOME/hooks.json` (normally `~/.codex/hooks.json`). Trusted projects can supply `.codex/hooks.json`. Review hook sources and changes with `/hooks`. Use a named permissions profile in `config.toml` to extend the built-in workspace profile. This example blocks shell network access and protects a named file under each workspace root. [Hook sources and trust](https://learn.chatgpt.com/docs/hooks) · [Permissions profiles](https://learn.chatgpt.com/docs/permissions)

```toml
default_permissions = "local-dev"
approval_policy = "on-request"

[permissions.local-dev]
extends = ":workspace"

[permissions.local-dev.filesystem.":workspace_roots"]
"secret-fixture.txt" = "deny"

[permissions.local-dev.network]
enabled = false
```

For unattended work, use `approval_policy = "never"` so the run surfaces operations that require approval. Check the effective profile when launching from a wrapper. A legacy `--sandbox` override can select a different policy. Codex execution rules govern approval for commands outside the sandbox. Reserve an allow rule for a tightly bounded command and exercise it with `codex execpolicy check`. [Approvals](https://learn.chatgpt.com/docs/agent-approvals-security) · [Execution rules](https://learn.chatgpt.com/docs/agent-configuration/rules)

## Agent harness hooks

- Use a synchronous `PreToolUse` command hook for a narrow check with an immediate answer, such as an argument or path convention for a known tool. Match the tool first, return quickly for ordinary calls, and return a short denial with an actionable reason. Use this for checks that apply even when no Git operation occurs. Keep staged-content checks in Git hooks and required restrictions in the access controls above.
- Use `PostToolUse` for feedback about a completed action. Use `async: true` for optional logging that can finish after the triggering event. Keep network calls, repository scans, builds, and test suites in explicit project checks or CI. Estimate synchronous cost as the number of matching calls times the observed latency, then measure representative sessions before widening the match.
- Limit hook input and logs to the fields needed. Review hook code and resolve it through an absolute path in a trusted directory. Shell strings, aliases, scripts, and interpreters are poor inputs for a general access policy.

**Claude Code.** Match native tools by name, such as `Bash` or `Edit|Write`. A failed or timed-out command hook normally lets `PreToolUse` proceed through permission checks. If the matching action must stop on hook failure, use `onFailure: "block"` on supported Claude Code versions (2.1.295 or later for command hooks) and test a missing executable as well as an explicit denial. [Claude Code hook reference](https://code.claude.com/docs/en/hooks#block-the-action-when-a-hook-fails)

**Codex.** `exec_command` matches as `Bash`. `write_stdin` continues an existing session without a new `PreToolUse`. Hosted tools have separate coverage, and an error, timeout, or malformed response can let a call proceed. Test the actual tool path the harness uses. [Codex hooks and tool coverage](https://learn.chatgpt.com/docs/hooks)

Both user settings files accept this command-hook shape. Merge it into existing settings and point the command at a reviewed executable.

```json
{
  "hooks": {
    "PreToolUse": [{
      "matcher": "^Bash$",
      "hooks": [{
        "type": "command",
        "command": "/absolute/path/to/check-bash",
        "timeout": 2
      }]
    }]
  }
}
```

Read the JSON payload on stdin. Return success with no output for pass-through. On explicit denial, write this JSON to stdout. [Claude Code `PreToolUse`](https://code.claude.com/docs/en/hooks#pretooluse) · [Codex `PreToolUse`](https://learn.chatgpt.com/docs/hooks#pretooluse)

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "This operation requires a separate authorized session."
  }
}
```

### Public PR disclosure review

Before pushing a branch, opening a PR, or editing a public PR, review the exact audience and the material that will become visible. Check the branch name, commit messages, code and test fixtures, PR title and body, links, and any attachments. Remove details learned from private repositories even if the same facts could be paraphrased. Omit client and company names, organization handles, internal paths, logs, and identifiers. Reproduce the issue from public sources or with synthetic data that carries none of those details. Repeat the review when the target or content changes.

Use a user-level `PreToolUse` hook to intercept `git push`, PR creation and editing through `gh`, and equivalent GitHub MCP tools. Resolve destination visibility at send time. Require an explicit completed review for public writes and block an unverifiable destination. Scan the PR text and outgoing ref names against a local list of protected names. Keep the list outside the repository and return a generic denial that omits matched names. A text match can catch known identifiers and private links. The person or agent reviewing the diff and draft must decide whether an apparently anonymized claim still came from a private source.

## Verify before making the settings global

1. Use a disposable directory with synthetic files and no production credentials. Run an ordinary edit or test and check the actual result. Request a denied action and check that it left no file or remote side effect.
2. Exercise both the shell and any enabled native file, web, or MCP tools against the relevant boundary. Check a direct command and a subprocess. For network checks, give the sandbox an endpoint that a control process can reach, then verify denial from inside.
3. Time several dozen matching calls with a representative JSON payload. Record the median and p95 and compare with an empty command. If necessary, narrow the matcher before adding more logic.

Measured on macOS with Claude Code 2.1.334 and Codex 0.173.0. In both CLIs, a `PreToolUse` fixture denied a marked `touch` and an ordinary `touch` created its file. A missing Claude Code hook executable let the call proceed by default and blocked it with `onFailure: "block"`. Both sandboxes denied reading a protected synthetic file and writing to a denied path outside the workspace. The Codex profile also blocked a loopback HTTP endpoint reachable from the control process. The hook tests used local mock model endpoints.

In a separate measurement of 60 local subprocess launches per command, the shell baseline took 3.3 ms median and 5.0 ms p95. Reading the hook JSON took 9.9 ms median and 10.5 ms p95 with Python 3.11 `-S`, and 18.5 ms median and 21.2 ms p95 with Node.js 24. These figures include runtime startup and omit the CLI and model round trip.
