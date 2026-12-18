# Rex CLI Quick Reference

Verified with Rex CLI and server `0.1.0-preview.23` (API revision 19) and Rex for macOS `1.0.0-preview.2`. The online reference and the installed CLI can differ. Check `rex version`, `rex skill show`, and `rex COMMAND --help` first. [CLI guide](https://www.superlogical.com/rex/docs/automate/cli) · [CLI reference](https://www.superlogical.com/rex/docs/reference/cli)

## Resolve the target

| Object | Meaning | Inspect |
| --- | --- | --- |
| Host or server | Runs the programs and owns their sessions | `rex hosts` and `rex -S HOST ls --json` |
| Session | Groups tabs | `rex ls --json` and `rex session inspect SESSION --json` |
| Window | CLI name for a tab in the app | `rex window ls -s SESSION --json` |
| Block | A pane, such as a terminal | `rex block inspect BLOCK --json` |
| Client | App connected to the server | `rex client ls --json` and `rex -C CLIENT actions --json` |

Use `rex whoami --json` when location is unclear. The inherited `REX_BLOCK` identifies the invoking pane. A full block ID can also scope commands with `-s`. Use `rex session inspect` to distinguish the invoking pane from the user's focused pane. Save the full IDs from JSON when chaining operations. For remote work put `-S HOST` before the subcommand and select a session on that host. [Command targets](https://www.superlogical.com/rex/docs/automate/cli#command-targets)

When the task refers to the focused pane **in this session**, get it from the session layout. For a particular session the user named, substitute its full ID for `$REX_BLOCK`.

```sh
view=$(rex session inspect "$REX_BLOCK" --json)
session=$(printf '%s\n' "$view" | jq -er '.session_id')
focused=$(printf '%s\n' "$view" | jq -er '
  .active_window_id as $active | .windows[] | select(.window_id == $active) | .focused_block_id
')
```

The invoking pane is still `$REX_BLOCK`, even if another pane in the session has focus. Outside Rex, list sessions with `rex ls --json` and use the ID of the intended session. Check with `rex session inspect` before retrying a timed-out creation so you can reuse the result if it already exists. [Agent targeting guide](https://www.superlogical.com/rex/docs/automate/agent-skill)

## Sessions and tabs

These commands use full session and window IDs returned by Rex. `rex session new` creates the first tab and pane. `rex window new` adds a tab to an existing session. [Rex CLI reference](https://www.superlogical.com/rex/docs/reference/cli)

```sh
created=$(rex session new Review -c "$PWD" --json)
session=$(printf '%s\n' "$created" | jq -er '.session_id')
first_pane=$(printf '%s\n' "$created" | jq -er '.initial_windows[0].block_ids[0]')
created_tab=$(rex window new -s "$session" Logs --focus=false --json)
tab=$(printf '%s\n' "$created_tab" | jq -er '.window_id')
rex session inspect "$session" --json
```

| Need | Operation |
| --- | --- |
| Rename a session or tab | `rex session rename "$session" Review` or `rex window rename -s "$session" "$tab" Logs` |
| Reorder sessions or tabs | `rex session move "$session" --after "$other_session"` or `rex window move -s "$session" "$tab" --index 1` |
| Focus a tab in a session | `rex focus -s "$session" "$tab"` |
| Show the session in a particular Rex app | Find the app with `rex client ls --json`, check `rex -C "$client" actions --json`, then use `rex -C "$client" do session.select session_id="$session"`. On macOS the session picker shortcut is listed [below](#keyboard-and-command-shortcuts). |
| Close a tab or session | `rex window close -s "$session" "$tab"` or `rex session kill "$session"` |

Creating a session and showing it in an app are separate operations. `rex window move` in `0.1.0-preview.23` reorders tabs inside one session. The online CLI reference also documents moving a tab between sessions with `--to`. Check `rex window move --help` on the connected setup before using that option. Closing a tab closes its panes. Killing a session closes every tab and pane in it, including running programs. [Session and window commands](https://www.superlogical.com/rex/docs/reference/cli)

## Open and arrange panes

To start a new program in a pane, use `rex split` with an explicit anchor. `--ratio 30` gives the new pane 30 percent of the split. Use `--focus=false` to preserve focus and `--keep-open` if a finished program's output should remain visible.

```sh
created=$(rex split -s "$session" -b "$first_pane" --split=right --ratio 30 \
  --focus=false --keep-open -c "$PWD" --json -- pnpm test)
pane=$(printf '%s\n' "$created" | jq -er '.block_ids[0]')
rex capture -b "$pane" --trim | tail -n 100
rex block call -b "$pane" process
```

| Need | Operation |
| --- | --- |
| Focus a pane or move focus directionally | `rex focus -s "$session" "$pane"` or `rex focus -s "$session" left` |
| Maximize a pane or restore its layout | `rex zoom "$pane" --on` or `rex zoom "$pane" --off` |
| Move or swap two panes | `rex move -s "$session" "$pane" below "$anchor" --ratio 30` or `rex swap -s "$session" "$pane" "$anchor"` |
| Reuse a named pane for tests or logs | `rex-pane run tests -- pnpm test`, `rex-pane capture tests`, `rex-pane close tests` |
| Interrupt a foreground process | `rex send-key -b "$pane" ctrl+c`, then check the process or shell prompt |
| Close a pane and its terminal | `rex block close -s "$session" "$pane"` |

For `split` and `move`, use `right`, `left`, `above`, or `below`. For directional `focus`, use `right`, `left`, `up`, or `down`. `move` and `swap` can operate across tabs within the same session and preserve the running programs. Confirm layout changes with `rex session inspect "$session" --json`. [Pane commands](https://www.superlogical.com/rex/docs/reference/cli)

For an existing interactive shell, capture the pane and confirm it is at a prompt before typing a command. `send` supplies text and `send-key ... enter` submits it. Use the destination pane's full ID and keep the agent's own terminal out of the input target.

```sh
rex capture -b "$pane" --trim | tail -n 25
rex send -b "$pane" 'git status --short' && rex send-key -b "$pane" enter
```

For a one-shot command whose exit code matters, use `rex run --wait` or `rex split --wait`. When the pane already exists, use `rex wait "$pane" --for 30s --json`. A timed-out wait can leave the program running. A pane kept open after its command exits retains output for inspection. [Running and waiting](https://www.superlogical.com/rex/docs/reference/cli)

## Preview files

Run `rex-preview` from the tab where the preview should appear. For a different tab, pass one of its full pane IDs with `--block`. The default player is `mpv` with the Kitty video output driver. The file and player must be available on the Rex server that launches the pane. [mpv video output](https://github.com/mpv-player/mpv/blob/master/DOCS/man/vo.rst)

```sh
rex-preview ./clip.mp4
rex-preview --block "$editor_block" ./diagram.png
rex-preview -- less ./notes.txt
```

| Current tab layout | Preview placement |
| --- | --- |
| One pane | Split left and right, preview on the right |
| A right-side pane already exists | Split the uppermost pane on the right edge into top and bottom, preview above |
| The top row is one full-width pane | Split that pane left and right, preview at the top right |

The helper prints the new pane ID and preserves keyboard focus. A zoomed pane is unzoomed so both panes are visible. Focus the preview to use player controls. In `mpv`, press Space to pause or resume and `q` to close the preview. Still images and the last frame of a finished video stay visible until you quit. [Rex split and zoom](https://www.superlogical.com/rex/docs/reference/cli)

## Live work summary

Use this layout when the user wants to follow and steer an agent's work from the same Rex tab. The left pane runs Codex or Claude. The right pane shows the latest human-readable summary, its buttons, and any inline PNGs.

### Open the workspace

From a single-pane agent tab, `rex-brief open` opens the summary on the right. Run from the agent pane or pass its full `block:` ID with `--block`.

```sh
rex-brief open
```

Place each image on its own Markdown line, such as `![Build workflow](/absolute/path/diagram.png)`. The PNG appears at that line, followed by its alt text as a caption. Use absolute paths when piping a live summary from stdin. Use angle brackets around paths with spaces, as in `![Build workflow](</absolute/path/my diagram.png>)`. The caption stays visible if the local PNG is unavailable.

Render Mermaid to PNG first, for example with `mmdc -i diagram.mmd -o /absolute/path/diagram.png` when Mermaid CLI is installed. For a whole Markdown document with embedded diagrams, use the project's renderer to expand Mermaid fences and capture the rendered result as a PNG. [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli#usage)

### Update and interact

Write a short Markdown summary in the user's language. The same pane refreshes when its file changes, and publishing an update preserves keyboard focus.

```sh
rex-brief update <<'MD'
# AI 作業サマリー

## 今やっていること
- 失敗した入力をローカルで再現しています。

## 確認済み
- テストで同じエラーに到達しました。

## 次
- 入力の扱いを直し、同じテストを再実行します。
MD
```

Publish the first summary when starting, replace it after a meaningful result, change of direction, or blocker, and publish the final result before replying. Write in the user's language and use a few short bullets. Include evidence or the action needed from the user when applicable. Keep logs, credentials, and internal reasoning out of the summary. The agent writes the summary directly and the pane refreshes when its file changes.

| Button | Draft for the agent |
| --- | --- |
| `差分を説明` | Explain the current changes in plain language. |
| `テストを再実行` | Rerun the checks relevant to the change and summarize the result. |
| `次の作業を確認` | Report progress and the next action. |

The click inserts a fixed prompt into the original pane's input when Codex or Claude is its foreground program. The summary reports that the draft is ready. The user reads or edits it in the agent pane, then presses Enter to submit it. When testing a button programmatically, use a disposable receiver pane and verify delivery before submitting there. [Rex terminal input](https://www.superlogical.com/rex/docs/reference/cli)

Run `rex-brief open` for a placeholder or to reopen the last summary. `rex-brief close` closes the managed pane and keeps its local Markdown. Call from the original AI pane, or use `rex-brief --block BLOCK update` and pass the original AI pane's full ID. This scopes the saved summary to one pane, even when the agent changes directories.

### Checkpoints

Keep the latest summary current with `update`. At a milestone in a long session, append a checkpoint with the result, evidence, and any unresolved decision. Keep each entry short enough to read in the right pane.

```sh
rex-brief checkpoint <<'MD'
# 検索結果の表示を確認

- 0 件と 1 件の表示を実際の画面で確認しました。
- 参照画像は ./review/search-empty.png です。
- 次にキーボードで操作を確認します。
MD
```

Click `作業ログ` in the summary pane to open the newest checkpoint. With that pane focused, use Left and Right to move between entries. Click `最新サマリー` or press Tab to switch views. `rex-brief log` prints the full timestamped Markdown in chronological order. Closing the summary or updating it keeps the checkpoint files. They live under `$XDG_STATE_HOME/rex-control/briefs/<agent-block-uuid>/` (default state directory `~/.local/state`). Use the original agent block ID to read an earlier pane's log, even after the pane has closed.

### Visual confirmation

In Rex, when the user says 「〜を見せて」 or asks for a preview, open the requested material in a side pane in the current tab unless they specify a different destination. Choose the viewer for the material.

- For a write-up that includes screenshots, diagrams, or a transcript, run `rex-brief open FILE.md`. It reuses the right-side brief pane in document mode. PNG paths can be relative to the Markdown file, and images appear in reading order alongside the text. Click the scrollbar track or drag its thumb to jump through the document. The mouse wheel, arrow keys, and Page Up / Page Down also scroll. `rex-brief open` returns to the live summary.
- Use `rex-preview FILE` for an image or video on its own. When the user wants an independently controlled media preview above a live summary, use `rex-brief review FILE`.
- Render a Mermaid diagram to PNG before opening it. Use the project's renderer when the diagram is embedded in a document.
- For text or command output, use a terminal viewer, such as `rex-preview -- less ./notes.txt` or `rex-preview -- sh -c 'git diff --color=always | less -R'`.

```sh
rex-brief open ./review/report.md
rex-brief close
```

Verify that the preview is open in the intended tab, then tell the user where it is. Put any notes about the preview in the Markdown document and leave it open while the user inspects it. If their decision is needed to proceed, record the pending decision and the artifact path in a checkpoint.

### Preview an explainer in Rex

Use this workflow when an explanation made with `explainer` is meant to be read while working in Rex. Start with the verified Markdown from the explainer. The right pane is a reading view alongside the explainer's HTML deliverable.

1. Open the verified Markdown directly if its figures are already local PNGs. If it references SVGs or interactive figures, reuse any PNG stills produced by the figure checks. Render additional stills from the verified figures as needed, then substitute their paths in a preview copy of the Markdown.
2. Keep each image reference on its own line where the surrounding text discusses it. Resolve relative paths from the Markdown file you will open.
3. Run `rex-brief open ./preview.md` with the actual Markdown path. Confirm that the figures appear inline in the current tab's right pane, and leave it open.

## Choose an operation

| Need | Shortcut or CLI |
| --- | --- |
| Run on another Rex host or reach its dev server | `rex -S HOST run -s SESSION -c DIRECTORY -- COMMAND` and `rex forward --help`. Choose and check the forwarding endpoint for the task. |
| Read workflow or activity events | `rex events -s SESSION --json` or bounded Lua listeners. Start a listener before the action if the transition matters. |
| Inspect or report progress, waiting, and completion | `rex-status show BLOCK` and `rex-status working 'Building' --id build`. [Program status](program-status.md) |
| Discover functions beyond the CLI | `rex actions`, `rex api list`, and `rex api describe METHOD`. Use `rex do` for Lua and client actions. [Lua scripts](https://www.superlogical.com/rex/docs/automate/lua-scripts) · [Server API](https://www.superlogical.com/rex/docs/reference/api) |

Rex options go before `--`. For a shell pipeline or shell operators, pass `sh -c '...'` explicitly. [Running commands](https://www.superlogical.com/rex/docs/reference/cli)

`rex skill status` shows agent integration status. This repository also ships a skill named `rex` that loads `rex skill show` for version-specific details. Rex can report a separately installed skill as `foreign`. Use the installed skill's own update path. The CLI and Lua/API discovery are useful even when the agent integration is absent. [Agent integration](https://www.superlogical.com/rex/docs/automate/agent-skill)

Program status and program resume have separate protocols. For restore behavior, check the program and Rex version, and the account's opt-in resume rules. [Session restore](https://www.superlogical.com/rex/docs/features/session-restore)

## Keyboard and command shortcuts

The macOS [Rex configuration](../config/shortcuts.lua) uses one modifier chord for three views.

| Press | Opens |
| --- | --- |
| Ctrl+Option+Command+A | Activity sidebar |
| Ctrl+Option+Command+P | Focused pane's activity |
| Ctrl+Option+Command+S | Session picker |

`rex config check` prints the effective path. Copy the bindings into that file on the Rex server, preserving any existing Lua configuration. Check the file with `rex config check`, then apply it with `rex config reload` and inspect the result with `rex keymap`. Connected clients can also have their own shortcuts in settings. Rex for macOS ships `Cmd+.` for Activity and `Cmd+D` or `Shift+Cmd+D` for splits. [Rex keyboard shortcuts](https://www.superlogical.com/rex/docs/customize/keyboard-shortcuts) · [Mac action IDs and defaults](https://www.superlogical.com/rex/docs/reference/mac-actions)

To use the shell shortcuts, put symlinks to the executable skill scripts in a directory on `PATH`. The examples assume `~/.local/bin` and a Claude Code installation of the skill. The scripts use Node.js 24+.

```sh
skill="$HOME/.claude/skills/rex"
mkdir -p "$HOME/.local/bin"
ln -s "$skill/scripts/status.mts" "$HOME/.local/bin/rex-status"
ln -s "$skill/scripts/pane.mts" "$HOME/.local/bin/rex-pane"
ln -s "$skill/scripts/preview.mts" "$HOME/.local/bin/rex-preview"
ln -s "$skill/scripts/brief.mts" "$HOME/.local/bin/rex-brief"
```
