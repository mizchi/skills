---
name: agentic-dev
description: Set up or operate an agent team that pushes directly to dev and promotes verified batches to main, with optional mizchi/outbox coordination over local files or SSH.
---

# Agent team development

Use this workflow in repositories that have adopted direct pushes for agent
work. Follow the repository's branch policy and the authority granted for the
current task. A small prototype or solo project may use direct `main` with the
repository's full checks instead of maintaining a separate `dev`.

## Standard workflow

Use Git, GitHub Actions, and the team's existing chat or issue. Workers write
to `dev`. One orchestrator selects and promotes a batch to `main`. Cut any
release from a specific verified `main` SHA.

- **Worker.** Start from a recorded `dev` SHA, declare repository-relative paths
  in the shared channel before editing, and coordinate with anyone who owns
  overlapping paths. Fetch `dev` at each commit boundary and before pushing.
  Rebase and re-sign unpublished commits when `dev` advances, then rerun the
  relevant checks. Verify ancestry before an explicit leased push. Report
  the published SHA, check results, and integration risks. Release your scope
  when finished.
- **Checks on dev.** Run Gitleaks on each outgoing range and confirm the
  corresponding GitHub run. Fast CI can run on request or on a schedule for
  changed SHAs.
- **Orchestrator.** Record the previous `main` and the selected `dev` SHAs.
  Verify a fixed candidate with Full CI and promotion security. Match the
  result to the exact candidate and the successful CI attempt. If a check
  fails, give the assigned worker the SHA, observable failure, check link,
  and requested change. After a repair, select a fresh candidate. Promote
  the verified SHA with an ancestry check and a lease against the recorded
  `main`. If the lease changes, reevaluate. Confirm the remote ref and report
  the old and new SHAs and check links in the team's channel.

In the sample repository, worker commits carry `Agent-Id` and `Task-Id` and
are signed with the worker's trusted key. Set `AGENT_ID` for the worker's
pre-push signature check. Maintainer changes use the repository's maintenance
path. For the exact Git and GitHub CLI commands, use the
[manual workflow](https://github.com/mizchi/agentic-dev-example/blob/69ae705aa541358557691a95dbbfabdee8808d44/docs/without_outbox.md).
Its fast-forward promotion assumes the recorded `main` SHA is an ancestor of
the selected `dev` SHA. After task squashing diverges their histories, use
the repository's squash-aware promotion procedure.

## Optional notifications and overlap warnings

Keep coordination in the existing channel when it meets the team's needs.
Use the [outbox setup](references/outbox.md) for shared notifications,
commit-time scope warnings, or workers on another machine. The sample's
Full CI installs outbox for its integration tests. Worker coordination
can still use the team's existing channel.
