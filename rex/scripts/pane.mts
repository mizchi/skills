#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { openState, select, statePath, type Entry } from "./registry.mts";
import { previewSplit, type Session } from "./preview.mts";

const usage = "pane.mts run NAME [--preview] [--interactive] -- COMMAND [ARG ...] | capture NAME | close NAME";
function main() {
  const [action, name, ...args] = process.argv.slice(2);
  const divider = args.indexOf("--");
  const flags = action === "run" && divider >= 0 ? args.slice(0, divider) : [];
  const preview = flags.includes("--preview");
  const interactive = flags.includes("--interactive");
  const rest = args.slice(flags.length);
  if (action === "--help") return console.log(usage);
  if (!name || flags.some(flag => flag !== "--preview" && flag !== "--interactive") ||
      (action === "run" ? rest[0] !== "--" || !rest[1] :
      !["capture", "close"].includes(action) || rest.length !== 0)) throw new Error(usage);
  const sessionTarget = process.env.REX_SESSION || process.env.REX_BLOCK;
  if (!sessionTarget) throw new Error("Run in a Rex pane or set REX_SESSION to the intended session ID");
  const cwd = process.cwd();
  const file = statePath();
  const db = openState(file);
  try {
    // Two callers checking the same anchor must not both create a split.
    db.exec("BEGIN IMMEDIATE");
    const view: Session = JSON.parse(execFileSync("rex", ["session", "inspect", sessionTarget, "--json"], {encoding: "utf8"}));
    const session = process.env.REX_SESSION || view.session_id;
    const rows = db.prepare("SELECT * FROM panes WHERE session=? AND cwd=? AND name=?")
      .all(session, cwd, name) as Entry[];
    const {anchor, entry} = select(view, process.env.REX_BLOCK, rows);
    let block = entry?.block;
    if (action === "run") {
      const command = JSON.stringify({args: rest.slice(1), path: process.env.PATH, interactive: interactive || undefined});
      if (!entry) {
        const token = randomUUID();
        const runner = fileURLToPath(new URL("./worker.mts", import.meta.url));
        const placement = preview ? previewSplit(view.windows.find(window =>
          window.layers.some(layer => layer.blocks.some(pane => pane.block_id === anchor)))
          ?.layers.find(layer => layer.kind === "tiled")?.layout) : { anchor, direction: "right" };
        block = execFileSync("rex", ["split", "-s", session, "-b", placement.anchor, `--split=${placement.direction}`,
          "--focus=false", "--label", name, "-c", cwd, "--shell=none", "--",
          process.execPath, runner, file, token], {encoding: "utf8"}).trim();
        db.prepare("INSERT OR REPLACE INTO panes VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)")
          .run(session, cwd, name, anchor, block, token, command);
      } else if (entry.command !== command || entry.finished === entry.revision) {
        db.prepare("UPDATE panes SET command=?, revision=revision+1 WHERE token=?").run(command, entry.token);
      }
    } else if (!entry) {
      throw new Error(`No managed pane named ${name} for this directory and anchor`);
    } else if (action === "close") {
      db.prepare("DELETE FROM panes WHERE token=?").run(entry.token);
    }
    db.exec("COMMIT");
    if (action === "capture") execFileSync("rex", ["capture", "-s", session, "-b", block!, "--trim"], {stdio:"inherit"});
    else console.log(block);
  } finally {
    db.close();
  }
}
try { main(); } catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
