# Live previews and interactive views

In the Lean port on Zed 1.30.2, the extension API exposed language-server integration but no general embedded HTML webview or custom panel. Check the API for the user's release before promising an in-editor port of a VS Code webview. Ask which interactions matter if the requirement specifically calls for a native interactive split. [Zed extension API](https://docs.rs/zed_extension_api/0.7.0/zed_extension_api/trait.Extension.html) · [Zed's document-opening implementation at v1.30.2](https://github.com/zed-industries/zed/blob/v1.30.2/crates/editor/src/items.rs)

## A live Markdown split

Generate a Markdown document at a stable per-project path owned by the extension. In the Lean example, the proxy writes `.lake/InfoView.md`. When the client advertises `window.showDocument.support`, request `window/showDocument` with the file URI. Use `takeFocus: false` for automatic opening, and handle the client's success result. For clients without that capability, expose the file path. [LSP showDocument](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#window_showDocument)

To set up the split, select the generated Markdown buffer, run **markdown: open preview to the side**, then return the source pane to the language file. Rewrite the same output as the user edits. Keep focus on the source, preserve the chosen layout and avoid reopening a tab on every refresh. Verify that an unsaved change alters a concrete value in the visible preview. [Lean extension and sample project](https://github.com/mizchi/zed-lean-extension)

## A view with hover, expansion or widgets

Host the interactive frontend in a browser when the user accepts a separate window. For the Lean port, reusing the upstream InfoView preserved its subexpression RPCs, lazy traces and widget runtime. Source-editor LSP hover and hover on an expression rendered *inside* this view are separate interactions. [Upstream Lean InfoView](https://github.com/leanprover/vscode-lean4/tree/v0.0.244/lean4-infoview)

- Have the LSP adapter advertise an open command in `executeCommandProvider.commands`, preserving the upstream commands. With the source buffer focused, **lsp command selector: toggle** invokes it via `workspace/executeCommand`. Open the browser on explicit invocation with `window/showDocument` and `external: true` when the client supports it. Exercise the command with the capability both present and absent.
- Serve the frontend on loopback on demand. Use a session-specific URL and validate the browser connection. In a remote worktree, check that the browser can reach the host running the server. Route its RPCs into the same language-server session that receives the editor's unsaved buffers. Give adapter requests distinct IDs and discard stale replies on cancellation or view closure. Keep stdout reserved for framed LSP messages and send logs to stderr.
- Track document URI, version and position. Apply `didOpen`, `didChange` and `didClose` in order and honor the negotiated position encoding. Standard LSP has no general notification for every caret move. In the tested Zed release, `documentHighlight` and some `codeAction` requests supplied usable positions. Trace the target release before relying on these signals. Background code-action requests with a `context.only` filter can point elsewhere. Before rendering a reply, check that its URI, version and position still match the active view.

## Test the interaction that could break

| Layer | Exercise | Observable result |
| --- | --- | --- |
| Zed | Install the dev extension in a fixture project and open the view from the source buffer. | The intended file or browser opens. After a source edit the displayed value changes and the source stays usable. |
| Real server over stdio | Put different text on disk and in `didOpen`, then send an unsaved `didChange`. Run once in a standalone file and once in a project with an imported dependency if both launch modes are supported. | The result reflects the in-memory text and resolves the project dependency. |
| Browser with the real server | Hover a rendered subexpression, then move away. | A tooltip shows its actual type (for example `n : Nat` has type `Nat`) and disappears. |
| Browser with the real server | Expand a collapsed trace, then collapse it. | The children are fetched on expansion, become visible and disappear on collapse. |
| Browser with the real server | Change a widget property in an unsaved buffer, then click the widget. | The displayed value takes the new property and responds to the click, e.g. an initial count changes from 3 to 9 after editing and to 10 after clicking. |

Give each browser behavior its own test and fresh state. A protocol-driven Playwright test can verify rendering and real server replies. Use an actual Zed session to verify the command palette entry, focus and pane placement.
