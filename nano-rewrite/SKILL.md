---
name: nano-rewrite
description: Use only when the user explicitly asks for a smaller reimplementation of a bloated module or repository under a frozen behavior contract. Isolate the author from the tests, verify with bounded repairs, and measure the same scope before and after.
---

# Nano rewrite

Use this on request for a deliberate reimplementation with executable
public-behavior checks.
Use `refactoring` for tracing the blast radius of a small change in existing code.
Use the project's normal fix workflow for bugs. Skip a rewrite without executable
checks. Require checks that exercise the actual guarantees before rewriting
cryptography, security-critical behavior, or concurrency-critical code. Carry
generated and vendored files unchanged.

## Roles and access

| Role | May see and do |
| --- | --- |
| Controller | Holds the records for both sides, decides the next step, and leaves all candidate implementation edits to the Author. |
| Spec/Test designer | Reads the original, writes the public spec and private checks, and never sees the candidate or its results. |
| Author | Starts in a fresh context and empty workspace. Receives the approved spec and allowed inputs. Tests, fixtures, baseline logs, and Git history are off limits. |
| Verifier | Runs deterministic integrity and behavior commands on a fixed candidate and records the outputs and exit statuses. |

Give the Author only the inputs listed in the spec and enforce access to them
with host permissions or a sandbox. Keep the private contract and runner outside
the Author's workspace and tool access. Isolate the candidate from private
artifacts during verification too. Drive it through public entry points from a
separate harness when it could otherwise read those artifacts. If the host
cannot isolate context or enforce file access, declare **degraded mode** before
starting and record which boundaries are procedural in the delivery report.

## 1. Preflight

Require a clean Git state, record the base commit, and create a separate worktree
and branch for controller integration. Run baseline and ablation work in scratch
copies of that base and leave the original checkout untouched. Agree on elapsed
time and a maximum number of repair rounds before starting.

**Gate.** Record the clean base SHA, worktree and branch, access mode, and agreed
budget.

## 2. Map and scope

Inventory the original before deciding what to rewrite.

| User-facing capability | Files | Dependencies | Existing checks | Size | Disposition |
| --- | --- | --- | --- | --- | --- |
| One row per capability | Original paths | Runtime and build | Public behavior exercised | Bytes, lines, files | Rewrite, carry, or drop |

Have the user select the scope and approve any drops. Write the spec around public
entry points, API signatures, behavior, errors, config and defaults, and CLI
arguments, output and exit status. Keep internal layout and names free. Record
dispositions and the file-inclusion rules for measuring the same feature set on
both sides, including how to handle files shared by several capabilities.

**Gate.** The user approves the capability table and scope, and the designer
hands the Controller a public spec.

## 3. Freeze the contract

Keep public-behavior tests. Exclude tests coupled to internals or rewrite them
against public entry points. Fill gaps with characterization tests whose
expected results the designer captures from the original. Use the same frozen
runner and environment for both sides. Require a check to detect a deliberate
break in its capability when feasible. Break one capability in a disposable
copy, run the check, and record the result or why the ablation was infeasible.

Run the final included checks at least twice on the unmodified base, from clean
state. Exclude and log flaky or failing checks, and reassess coverage after
exclusions. Carry an untested capability by default, drop it only with the
user's approval, or stop if neither disposition fits the task. Return to the
scope gate if the approved disposition changes.

**Gate.** The final included checks pass both baseline runs. Seal the private
contract directory containing the approved scope and measurement rules, spec,
runner and invocation/environment record, tests, fixtures and expected data,
baseline results, exclusions, and coverage or ablation notes. Keep the manifest
in Controller custody outside both the contract directory and the Author's
reach. Record the final check IDs, so skipped checks and empty runs are visible.

## 4. Rewrite

Give the fresh Author the spec and a writable empty workspace without Git
metadata. The default permits a read-only export of the original implementation
with tests and history stripped. Reading the original source disqualifies the
rewrite from clean-room status. Supply only dependencies and build inputs that
preserve the declared boundary.

Ask for readable code with clear names and useful comments. Treat the size
target as advisory and preserve every agreed capability. Integrate explicitly
carried files unchanged in the Controller's worktree.

**Gate.** Record a fixed candidate snapshot and confirm that carried files
match the base.

## 5. Verify and repair

Verify the contract hash manifest first. Run the entire frozen check set against
the fixed candidate and record each check as passed, failed, or unrun. Recheck
the manifest after execution and keep mutable run output outside the contract.
Require every included check to run and pass on the deliverable snapshot.

For a failed check, tell the Author the capability, error kind, public or
candidate location, and what the assertion compared at the behavior level.
Keep test bodies, private paths, raw logs, and hidden inputs and expected values
private. Repair only the candidate and run the full gate again after every edit,
including edits after a pass. Stop on a round with the same or fewer passing
checks, or when the agreed time or round budget runs out. Keep scope fixed
through verification. A missed size target leaves all capabilities in scope.

**Gate.** Record a fully checked pass or an incomplete/failed result with the
reason. Tie the result to the tested snapshot.

## 6. Deliver

- List capabilities kept, dropped, and carried.
- List passed, failed, and unrun checks, with excluded internal, flaky, or
  baseline-failing checks and the reasons for exclusion.
- Report before and after bytes, lines, and files for the same rewritten
  capability scope, using the frozen inclusion rules even if files moved or
  were consolidated. Report dropped features and carried files separately.
  If shared files prevent a defensible comparison, explain the overlap and
  omit the headline reduction.
- Record the access mode, residual risks, and gaps in what the checks establish.
  Merge, push, or open a PR only on the user's instruction.

**Gate.** Hand over the report and the verified snapshot or the last attempted
snapshot with its recorded status.

## Helper

Use Node.js 24+ and [scripts/contract.mjs](scripts/contract.mjs).

```sh
node scripts/contract.mjs seal CONTRACT_DIR MANIFEST.json
node scripts/contract.mjs verify CONTRACT_DIR MANIFEST.json
node scripts/contract.mjs measure BEFORE_DIR AFTER_DIR [--tokenizer COMMAND [ARG...]]
```

Run these with the installed script's path. Seal records relative paths,
directory entries, and file permission bits and SHA-256 content hashes. It creates
the manifest once. Verify detects added, removed, and changed entries against
the trusted manifest. Contract directories need at least one file. All inputs
are ordinary files and directories. Use stable snapshots and keep the manifest
and run output out of the input trees.

For measurement, stage two trees containing only files selected by the same
scope and inclusion rules. The helper counts every regular file, raw bytes, and
lines (LF bytes plus a final unterminated line in a nonempty file). State which
source, test, build, docs, generated, vendor, and artifact files the rules
include or exclude. Optionally supply a tokenizer command and arguments. It
reads each file's bytes on stdin and prints a nonnegative integer on stdout.
The helper sums the per-file counts. Record the tokenizer and version if used.

Exit codes are `0` for success, `1` for a contract mismatch, and `2` for invalid
input or a command that could not complete. Integrity verification is a separate
gate from running the behavior checks.

## Limits

Passing frozen checks establishes the observed outcomes on those cases.
Equivalence remains unproven. Repair summaries still disclose information that
can lead to fitting the checks. The result depends on the spec and check
coverage. Budget for characterization, isolation, repeated runs, and repair.

Inspired by [NVlabs/nanolize](https://github.com/NVlabs/nanolize).
