#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const usage = `Usage:
  rex-status STATE [MESSAGE] [--id ID] [--app APP] [--title TITLE]
             [--kind permission|question|auth] [--progress 0..100]
  rex-status show [BLOCK]

States: idle, working, blocked, done, error, clear. Emit from the target terminal.
Show reads the supplied Rex block, or REX_BLOCK. Clear without an ID clears every record.`;

function base64Text(value: string, key: string, maxBytes: number): string {
  if (/\p{Cc}/u.test(value) || Buffer.byteLength(value, "utf8") > maxBytes) {
    throw new Error(`${key} must be a single line without control characters and at most ${maxBytes} UTF-8 bytes`);
  }
  return Buffer.from(value, "utf8").toString("base64");
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    help: { type: "boolean", short: "h" }, id: { type: "string" },
    app: { type: "string" }, title: { type: "string" }, kind: { type: "string" },
    progress: { type: "string" },
  } });
  const [state, message] = positionals;
  if (values.help || positionals.length === 0) { console.log(usage); return; }
  if (positionals.length > 2) throw new Error("Quote the message as one argument");
  if (state === "show") {
    if (Object.keys(values).length) throw new Error("Show accepts only a block ID");
    const block = message ?? process.env.REX_BLOCK;
    if (!block) throw new Error("Pass a block ID or run from a Rex terminal with REX_BLOCK");
    const result = spawnSync("rex", ["do", "com.superlogical.terminal.program_status", "-b", block, "--json"],
      { stdio: "inherit" });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    return;
  }
  if (!["idle", "working", "blocked", "done", "error", "clear"].includes(state)) {
    throw new Error(`Unknown state: ${state}`);
  }
  const fields = [`state=${state}`];
  if (values.id !== undefined) {
    if (values.id.length > 128 || !/^[A-Za-z0-9_.+-]{1,32}(\/[A-Za-z0-9_.+-]{1,32}){0,7}$/.test(values.id)) {
      throw new Error("Invalid status ID");
    }
    fields.push(`id=${values.id}`);
  }
  if (values.app !== undefined) {
    if (!/^[A-Za-z0-9_.+-]{1,32}$/.test(values.app)) throw new Error("Invalid application ID");
    fields.push(`app=${values.app}`);
  }
  if (values.kind !== undefined) {
    if (state !== "blocked" || !["permission", "question", "auth"].includes(values.kind)) {
      throw new Error("Use --kind permission, question, or auth with blocked");
    }
    fields.push(`kind=${values.kind}`);
  }
  if (values.progress !== undefined) {
    if (!["working", "blocked"].includes(state) || !/^(100|[1-9]?\d)$/.test(values.progress)) {
      throw new Error("Use --progress 0..100 with working or blocked");
    }
    fields.push(`progress=${values.progress}`);
  }
  if (values.title !== undefined) fields.push(`title=${base64Text(values.title, "Title", 192)}`);
  if (message !== undefined) fields.push(`msg=${base64Text(message, "Message", 2048)}`);
  if (!process.stdout.isTTY) throw new Error("Run in the target terminal so it receives the status sequence");
  process.stdout.write(`\x1b]7501;${fields.join(":")}\x1b\\`);
}

try { main(); } catch (error) {
  console.error(`rex-status: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
