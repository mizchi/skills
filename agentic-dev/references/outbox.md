# Optional outbox for agent workers

`mizchi/outbox` v0.1.0 is the pinned single-binary journal used in
`agentic-dev-example`. The sample installs it on Linux and macOS for amd64
and arm64 with checksum verification. In a checkout of that repository:

```sh
mkdir -p "$HOME/.local/bin"
sh experiments/install_outbox.sh "$HOME/.local/bin/outbox"
export OUTBOX_BIN="$HOME/.local/bin/outbox"
```

Each terminal that uses the example needs `OUTBOX_BIN` or `outbox` on `PATH`.
The sample also needs Node.js 24 and npm.

## Same-host workers

Create one existing journal directory outside the checkouts and give its
absolute path to each process as `AGENT_OUTBOX`. Give each worker a distinct
`AGENT_ID`. Use `AGENT_TASK` if the commit hook should fill in the task trailer.
Enable the repository hooks in each checkout that needs scope warnings.

```sh
export AGENT_OUTBOX=$(mktemp -d)
export AGENT_ID=formatter
export AGENT_TASK=uppercase_greeting
git config --local core.hooksPath .githooks
node experiments/agent_events.mjs declare src/format.mjs
```

In a second terminal, set the same `AGENT_OUTBOX` and binary location and
run `node experiments/agent_events.mjs watch`. It replays declarations and
streams new events. In a worker checkout, `watch --worktree` with its
`AGENT_ID` records in-scope edits. In-scope commits also record activity.
A scope expires after 15 minutes without a work record by default. Record
work without file changes using `activity`. Use `release` when done.

For a local smoke test, declare a second scope that contains the first,
stage a file covered by both, and run `git hook run pre-commit` with the
first worker's environment. The hook warns and exits successfully. Release
the second scope and run the hook again to check that the overlap clears.

## Initial SSH setup

The worker makes an outbound SSH connection to the outbox host. Install the
pinned binary on both hosts. On the host, create a shared journal directory
owned by the SSH login account. Use absolute paths for the binary and the
directory in the forced command.

1. On the worker, generate a key with a unique filename for that worker.
   Keep the private key there and pass its `.pub` file to the host operator.

   ```sh
   ssh-keygen -t ed25519 -f ~/.ssh/outbox-exe-worker-1
   ```

2. On the host, append the worker's public key to the login account's
   `~/.ssh/authorized_keys` with a forced `outbox serve` command. Replace
   `WORKER_PUBLIC_KEY` with the public key data. Use the worker ID that the
   launcher will send.

   ```text
   restrict,command="/usr/local/bin/outbox serve /srv/outbox exe-worker-1 scope_declared scope_activity scope_released" ssh-ed25519 WORKER_PUBLIC_KEY
   ```

   The allowlist controls publish operations for that worker. A key granted
   access can read the whole journal through snapshot and watch. Use separate
   journal directories for separate read audiences. Omitting event types
   gives read-only access. [outbox v0.1.0 SSH protocol](https://github.com/mizchi/outbox/blob/v0.1.0/README.md#ssh) · [OpenSSH authorized_keys](https://man.openbsd.org/sshd.8#AUTHORIZED_KEYS_FILE_FORMAT)

3. On the worker, add an SSH alias for the reachable host and login account.
   Obtain the host key fingerprint from the host operator and compare it
   before approving the first connection. [OpenSSH client configuration](https://man.openbsd.org/OpenBSD-7.8/ssh_config.5)

   ```sshconfig
   Host team-outbox
     HostName outbox.example.com
     User outbox
     IdentityFile ~/.ssh/outbox-exe-worker-1
     IdentitiesOnly yes
   ```

4. On the worker, confirm that the connection returns a snapshot. In this
   example a configured `OUTBOX_BIN` takes precedence over `PATH`. Then run the
   launcher with the worker ID from the forced command and a repository-relative
   scope.

   ```sh
   printf '%s\n' '{"op":"snapshot"}' | "${OUTBOX_BIN:-outbox}" ssh team-outbox
   npm run worker -- team-outbox exe-worker-1 parser src/ -- codex
   ```

   Expect an `events` array and an `as_of_ms` timestamp from the snapshot.
   The launcher declares the scope, watches work and notifications, passes
   hook settings to the child, and releases the scope on exit. A host key
   or authentication error should be resolved before retrying the launcher.
   If snapshot works but publishing fails, compare the actor and event
   allowlist with the launcher and check directory ownership.

The outbox host timestamps events. Reconnecting to watch replays stored
events. A consumer that resumes processing can deduplicate by event ID.
For batch commands, branch health reporting, and the Codex and Claude Code
relay, see the [outbox walkthrough](https://github.com/mizchi/agentic-dev-example/blob/69ae705aa541358557691a95dbbfabdee8808d44/docs/with_outbox.md).
