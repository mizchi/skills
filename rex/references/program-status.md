# Rex Program Status

OSC 7501 reports the state of a program in its terminal. Rex can show the information in its session picker, tab indicators, and Activity view. A shell command that emits a report must run in the target pane's PTY. Agent tool stdout often belongs to the tool harness, even when it inherits `REX_BLOCK`. Use `rex run` or `rex-pane` to put a reporting process in the intended terminal. [Program Status Protocol](https://www.superlogical.com/rex/docs/build/program-status)

## Report and inspect

```sh
rex-status working 'Running the suite' --id checks/unit --app tests --progress 35
rex-status blocked 'Choose a test account' --id checks/unit --app tests --kind question
rex-status done 'Unit tests passed' --id checks/unit --app tests
rex-status show "$REX_BLOCK"
rex-status clear --id checks
```

Build steps, log watchers, and interactive programs can report different IDs in the same terminal. Use one stable ID for a job. Each report replaces that record, so repeat `--app` and `--title` on updates where they should survive. An `app` can also be inherited from an ancestor. `clear --id checks` clears the `checks` record and all its children. `clear` without an ID clears every record in the terminal. [Records and keys](https://www.superlogical.com/rex/docs/build/program-status)

| State | Use |
| --- | --- |
| `idle` | Waiting for the next instruction at rest |
| `working` | Running. Include progress only if it is measurable. |
| `blocked` | Waiting on a user action. Use `permission`, `question`, or `auth` as appropriate. |
| `done` or `error` | A result is available or the job failed. Report before the program exits. |
| `clear` | Remove the addressed record and its descendants. |

`working` and `blocked` can disappear at process exit or the next shell prompt. A program that genuinely needs a response should report `blocked` while it stays alive and waits. `done` and `error` survive exit and the next prompt, subject to Rex's display and acknowledgement behavior. Status describes what a program reports. Use `rex wait` or `rex run --wait` for its exit code and preserve that exit code in wrappers. [State lifetime](https://www.superlogical.com/rex/docs/build/program-status#states)

For a test run, emit status around the command in the same shell process. This keeps the working record active until the test finishes.

```sh
rex run --keep-open --focus=false --wait -- sh -c '
  rex-status working "Running tests" --id checks --app tests
  if pnpm test; then
    rex-status done "Tests passed" --id checks --app tests
  else
    result=$?
    rex-status error "Tests failed" --id checks --app tests
    exit "$result"
  fi
'
```

For a different pane or host, use the native read operation with the exact block ID. The default `rex-status show` call reads `REX_BLOCK` from the current shell.

```sh
rex do com.superlogical.terminal.program_status -b "$block" --json
rex -S HOST do com.superlogical.terminal.program_status -b "$remote_block" --json
rex events -s "$block" --json
```

The read result has a `records` array. Lua can subscribe to `terminal.program_status_changed` for updates. Keep descriptions short and omit credentials, private identifiers, and other text that should stay out of connected clients and event subscribers. [Server API](https://www.superlogical.com/rex/docs/reference/api) · [Lua events](https://www.superlogical.com/rex/docs/reference/events)
