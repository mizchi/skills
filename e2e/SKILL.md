---
name: e2e
description: Write, review, and run browser tests with Playwright Test or the e2e.com framework. Use for locators, assertions, network waits and mocks, authentication, CI failures, or e2e agent goals and replay caching.
---

# End-to-end testing

- For `@playwright/test` or `playwright.config.*`, use the [Playwright Test guide](references/playwright.md). [日本語](references/playwright-ja.md)
- For the `e2e` npm package, `e2e.config.*`, or e2e.com, use the [e2e framework guide](references/e2e-dev.md) for a keyless smoke test, agent goals, and replay. Keep actions that are themselves under test, such as keyboard shortcuts, explicit in code.

Use locators and assertions to wait for observable behavior. For failures that only occur in CI, inspect the trace, browser project, and shard before adjusting retries.

## Passing checks honestly

- Make a failing check pass by fixing what it checks. Do not skip, delete or weaken a test, loosen an assertion or threshold, silence a warning or lint, or accept a regenerated snapshot to get a pass, unless the user asked for that change.
- When expected output must change, read the diff and say why each change is correct. A snapshot that the code under test regenerated also records that code's bugs.
- If the check still fails, stop and report which check fails, its output, and what you tried. Do not report a partial or skipped run as a pass.
- For a new or changed test, confirm that it can fail: break the behavior once, watch the test fail, then restore it.

In browser tests this includes `test.skip`, `test.fixme`, a leftover `test.only`, raised `retries` or timeouts, `page.waitForTimeout`, and `expect.soft` in place of a failing assertion. Find the cause in the trace before changing retries.
