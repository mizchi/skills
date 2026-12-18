---
name: rex
description: Use for Rex sessions, tabs, reusable command panes, remote hosts, shortcuts, OSC 7501 program status, or when the user asks to see a result in Rex.
---

# Rex

Use [the CLI quick reference](references/cli.md) to choose the operation. Use `rex version`, `rex skill show`, and `rex COMMAND --help` to check the installed version before relying on a feature. Use full IDs for mutations. From a Rex terminal, `rex session inspect "$REX_BLOCK" --json` finds the session containing the pane. With no valid block, use `rex whoami --json` and `rex ls --json` to select the session.

For layout and lifecycle operations, see [sessions and tabs](references/cli.md#sessions-and-tabs) and [panes](references/cli.md#open-and-arrange-panes). Resolve the target before sending input, interrupting programs, or closing resources.

## Show the requested result

In a Rex session, treat “show me …” (「〜を見せて」) as a request to open the result on the right of the current tab. Honor any other destination the user specifies. For a write-up with screenshots, diagrams, or transcripts, prepare one Markdown file and run `rex-brief open FILE.md`. Put each local PNG on its own Markdown image line where it belongs in the document. For an `explainer` document, follow [Preview an explainer in Rex](references/cli.md#preview-an-explainer-in-rex). Capture the actual application state when showing UI and render Mermaid to PNG. For standalone media use `rex-preview FILE`. For command output use `rex-preview -- COMMAND`. Verify the result in the intended tab and leave it open. See [visual confirmation](references/cli.md#visual-confirmation).

## Live work summary

Use `rex-brief update` for the latest summary. In a long session, use `rex-brief checkpoint` to append a timestamped record when you verify an important result, make a decision, encounter a blocker, or reach a handoff. The user can reopen these records from the summary pane. A click on an agent action drafts a prompt in the original pane. The user reviews it there and presses Enter. See [the live summary and checkpoint workflow](references/cli.md#live-work-summary).

## Preview files

Use `rex-preview FILE` to play a local image or video in the invoking tab, or `rex-preview -- COMMAND` for another terminal previewer. The helper opens a pane on the right in a single-pane tab, or above the top-right pane when a right column already exists. See [preview placement and controls](references/cli.md#preview-files).

## Program status and keyboard shortcuts

- In the target terminal, use `rex-status working 'Running tests' --id checks` and `rex-status done 'Tests passed' --id checks`. Use `rex-status show BLOCK` to read a pane's records from another shell. See [the program status guide](references/program-status.md) for `blocked`, `error`, progress, lifetime, events, and the equivalent native Rex command.
- [The shortcut config](config/shortcuts.lua) binds Ctrl+Option+Command plus `A`, `P`, or `S` on macOS to open the activity sidebar, pane activity, or session picker. See [shortcut setup](references/cli.md#keyboard-and-command-shortcuts) to load it and expose `rex-status` and `rex-pane` on `PATH`.

## Reusable command panes

Use `rex-pane` with Node.js 24+ and the Rex CLI on macOS or Linux. Run it from the directory where the command should execute and give the pane a stable name. Without the shell shortcut, call `node /path/to/rex/scripts/pane.mts` with the same arguments. [Pane helper](scripts/pane.mts)

```sh
rex-pane run tests -- pnpm test
rex-pane capture tests
rex-pane run tests -- pnpm test --watch
rex-pane close tests
```

- **Run.** Opens a right split and leaves the editor focused. It prints the block ID as soon as Rex accepts the request. Use `capture` to see command output and the eventual exit status. A finished command can be run again in the same pane.
- **Reuse.** The same command keeps running. Changing the executable or its arguments stops the previous process group and starts the replacement in the same pane. Commands receive an argv array and the caller's PATH. Output streams to the pane. Use this for noninteractive commands such as test runners and log viewers. For a pipeline, pass `sh -c '...'` explicitly.
- **Close.** Requests shutdown of this named pane and its command group. Manually closing it in Rex also releases the pane. The next run can open it again.

Pane ownership is scoped to the working directory, Rex session, name and editor pane. If the inherited `REX_BLOCK` has disappeared, the script first looks for the registered pane in that session. A single match can be controlled while another tab is active. On first use without a valid block, the active tab supplies the anchor. To target a particular editor, pass a live `REX_BLOCK`. The script consults `rex session inspect` on each invocation and uses a private SQLite registry under `${XDG_STATE_HOME:-$HOME/.local/state}/rex-control/` to serialize concurrent launches.

The helper resolves the session from the shell's `REX_BLOCK`. From another local shell, use `rex ls --json` and set `REX_SESSION` to the intended session ID. An explicit session is also useful when an inherited block ID has gone stale. For an existing interactive terminal, use the Rex CLI with its exact block ID (`rex capture`, `rex send`, `rex send-key`). The named commands above operate on panes created by this helper.
