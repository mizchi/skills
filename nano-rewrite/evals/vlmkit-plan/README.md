# vlmkit-plan characterization tests

These tests were recovered from the 2026-12-18 real-repository eval for the `nano-rewrite` skill. This copy is eval material. The target was `packages/vlmkit-plan/src/plan.ts` in `mizchi/vlmkit` at base commit `2c25e81f`. A Spec/Test designer session used only public entry points to derive expected values from the original implementation and confirm them against it. The full report is at `~/workspace/your_files/nano-rewrite-eval-2026-12-18.md`.

## Run in vlmkit

The `.fixture` suffix keeps the file out of test discovery in the skills repository. The test needs the `vlmkit-plan` package to resolve `./index.ts` and `vite-plus/test`.

Copy `fixtures/plan.characterization.test.ts.fixture` from this directory into a vlmkit checkout as `packages/vlmkit-plan/src/plan.characterization.test.ts`. Run both commands from the vlmkit root.

```sh
vp test run packages/vlmkit-plan/src
vp check --no-fmt --no-lint packages/vlmkit-plan/src
```

## Recorded results

The frozen eval set passed 42/42. After recovery, the characterization tests passed 10/10 on two runs and again after formatting. The `vlmkit-plan` package suite passed 48/48, and typecheck passed. The rewrite candidate went unmerged. It reduced line count by 11.1% and increased byte count by 0.7% (23,083 to 23,239 bytes). The recovered tests are the lasting result of the eval.

## Known gap

The recovered tests omit the whitespace role-string case. For input `' role=button[name="Save"]'`, the original produced `button[name="save"]` and the candidate produced `button "Save"`. A post-hoc comparison probe found the difference in a standalone script. Recovery preserved the existing tests, so the probe stayed outside the fixture.
