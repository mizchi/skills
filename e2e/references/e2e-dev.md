# Browser tests with the e2e framework

Use this guide for the `e2e` npm package from e2e.com. Its web engine uses Playwright internally, with its own runner, config, and fixtures. Keep the two runners' test discovery patterns separate if both are installed.

## Run a keyless Chromium smoke test

Use a scratch directory with a minimal `package.json` such as `{"name":"e2e-trial","private":true}`. The example pins `e2e` 0.26.1 and `@e2e-dev/web` 0.17.2. Use a supported Node.js 24 patch release that satisfies the package engines and pnpm 12.

```sh
pnpm add -DE e2e@0.26.1 @e2e-dev/web@0.17.2
pnpm exec e2e-web install chromium
```

Create `app.mjs` with a form that submits via a button or a keyboard shortcut.

```js
import { createServer } from "node:http";

createServer((_request, response) => {
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(`<!doctype html>
    <form>
      <label>Note <input name="note"></label>
      <button>Save note</button>
    </form>
    <p role="status"></p>
    <script>
      const form = document.querySelector("form");
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        document.querySelector('[role="status"]').textContent =
          "Saved: " + form.elements.note.value;
      });
      form.addEventListener("keydown", (event) => {
        if (event.ctrlKey && event.key === "Enter") form.requestSubmit();
      });
    </script>`);
}).listen(Number(process.argv[2]), "127.0.0.1");
```

Create `e2e.config.ts`. The runner picks a free port, starts the app, waits for it to answer, and stops it after the run.

```ts
import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

export default {
  targets: [{
    name: "chromium",
    engine: web(),
    app: {
      url: "http://127.0.0.1:0",
      command: { executable: "node", args: ["app.mjs", "{port}"] },
    },
  }],
} satisfies E2EConfig;
```

Create `tests/note.e2e.ts`.

```ts
import { expect, test } from "e2e";

test("Control+Enter saves the note", async ({ app, screen }) => {
  await app.open("/");
  const note = screen.getByRole("textbox", { name: "Note" });
  await note.fill("draft");
  await note.press("Control+Enter");
  await expect(screen.getByRole("status")).toHaveText("Saved: draft");
});
```

```sh
E2E_TELEMETRY_DISABLED=1 pnpm exec e2e run --target chromium tests/note.e2e.ts
```

Expect one passing test. To check that it catches the shortcut regression, remove the fixture's `keydown` handler and rerun. The status assertion should fail even though the Save button still works.

Verified on macOS with Node.js 24.22.2 and pnpm 12.25.1. Chromium passed with the handler present and reported `ASSERTION_FAILED` with the handler removed.

In an existing app, use its actual URL and start command. For a running development server, set `app.url` and omit `app.command`. Use `pnpm exec e2e doctor` if setup fails and inspect `.e2e/report.json` for test outcomes. For guided scaffolding, `pnpm dlx e2e init` offers a **Skip for now** model option and can add agent configuration. Use `pnpm exec e2e guide` to read the instructions bundled with the installed version. [Quickstart](https://e2e.com/docs/quickstart) · [Web engine](https://e2e.com/docs/web) · [Debugging](https://e2e.com/docs/debugging)

## Add an agent goal

Configure a model provider in `agents.default`. For example, with Vercel AI Gateway, run `pnpm add -D ai`, import `gateway` from `ai`, and add `agents: { default: { model: gateway("openai/gpt-6-luna-fast") } }` to `e2e.config.ts`. Provide `AI_GATEWAY_API_KEY` through the environment. Model-backed steps can send page observations to the provider, so use seeded test data and follow the framework's secret-handling API for credentials. [Models](https://e2e.com/docs/models) · [Security](https://e2e.com/docs/security)

Keep the locator-based shortcut test above and add a separate goal for the workflow where either save path is acceptable.

```ts
import { expect, test } from "e2e";

test("a visitor can save a note", async ({ app, agent, screen }) => {
  await app.open("/");
  await agent.act("Enter draft in the Note field and save the note");
  await expect(screen.getByRole("status")).toHaveText("Saved: draft");
});
```

Save it as `tests/agent.e2e.ts` and run `pnpm exec e2e run tests/agent.e2e.ts`. Use a locator for the exact input when the input method is what the test covers, and a locator assertion for any result you can express precisely. An agent given the goal of saving a note may click Save, which would leave the shortcut untested. Reserve `agent.assert` for judgments that need a model. With the built-in agent, `agent.assert`, `agent.waitFor`, and `agent.extract` call the model on each execution. [Core concepts](https://e2e.com/docs/core-concepts) · [tsuemura's article](https://zenn.dev/tsuemura/articles/81194bee65de6a)

## Check replay behavior before relying on it

- Run the agent test twice with the same inputs. A verified `agent.act` can be recorded in `.e2e/cache/` after a later check passes in read-write mode. Inspect the execution report for recorded versus replayed steps. Cached actions can fall back to a live agent when the UI changes.
- Run `pnpm exec e2e run --no-cache tests/agent.e2e.ts` to exercise the live path. Use `--strict-cache` to fail on a stale recording. Missing entries, read failures, and recordings with gaps can still run live, so use locator-only tests for a gate that must make zero model calls.
- CI defaults to read-only replay when cache settings are omitted. If you share recordings, review their contents first because non-secret values entered by the agent can be stored verbatim. [Replay cache](https://e2e.com/docs/cache)
