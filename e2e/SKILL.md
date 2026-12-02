---
name: e2e
description: Write, review, and run browser tests with Playwright Test or the e2e.com framework. Use for locators, assertions, network waits and mocks, authentication, CI failures, or e2e agent goals and replay caching.
---

# End-to-end testing

- For `@playwright/test` or `playwright.config.*`, use the [Playwright Test guide](references/playwright.md). [日本語](references/playwright-ja.md)
- For the `e2e` npm package, `e2e.config.*`, or e2e.com, use the [e2e framework guide](references/e2e-dev.md) for a keyless smoke test, agent goals, and replay. Keep actions that are themselves under test, such as keyboard shortcuts, explicit in code.

Use locators and assertions to wait for observable behavior. For failures that only occur in CI, inspect the trace, browser project, and shard before adjusting retries.
