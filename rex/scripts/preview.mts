#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

type Layout = {
  block_id?: string;
  split?: { direction: string; before: Layout; after: Layout } | null;
};

type Window = {
  window_id: string;
  focused_block_id: string;
  zoomed_block_id?: string | null;
  layers: { kind: string; layout: Layout | null; blocks: { block_id: string }[] }[];
};

export type Session = { session_id: string; active_window_id: string; windows: Window[] };

const usage = `Usage:
  rex-preview [--block BLOCK] FILE
  rex-preview [--block BLOCK] -- COMMAND [ARG ...]

Use the calling pane's tab, or select a tab by passing one of its block IDs.`;

export function previewSplit(layout: Layout | null | undefined) {
  if (!layout) throw new Error("The target tab has no tiled Rex layout");
  let node = layout;
  let direction: "right" | "above" = "right";
  while (node.split) {
    const split = node.split;
    if (split.direction === "horizontal") {
      direction = "above";
      node = split.after;
    } else if (split.direction === "vertical") {
      node = split.before;
    } else {
      throw new Error(`Unrecognized Rex split direction: ${split.direction}`);
    }
  }
  if (!node.block_id) throw new Error("The Rex layout has no pane at the preview position");
  return { anchor: node.block_id, direction };
}

function rex(...args: string[]): string {
  return execFileSync("rex", ["--autostart=false", ...args], { encoding: "utf8" });
}

export function previewFileCommand(path: string): string[] {
  const file = resolve(path);
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error("Not a regular file: " + file);
  return ["mpv", "--vo=kitty", "--image-display-duration=inf", "--keep-open=yes", "--", file];
}

function main() {
  const args = process.argv.slice(2);
  const separator = args.indexOf("--");
  const { values, positionals } = parseArgs({
    args: separator === -1 ? args : args.slice(0, separator),
    allowPositionals: true,
    options: { block: { type: "string", short: "b" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help || args.length === 0) { console.log(usage); return; }

  let command: string[];
  if (separator === -1 && positionals.length === 1) {
    command = previewFileCommand(positionals[0]);
  } else if (separator !== -1 && positionals.length === 0 && args[separator + 1]) {
    command = args.slice(separator + 1);
  } else {
    throw new Error(usage);
  }

  const block = values.block ?? process.env.REX_BLOCK;
  const target = block || process.env.REX_SESSION;
  if (!target) throw new Error("Run in a Rex pane or pass --block with the target pane's full ID");
  const session: Session = JSON.parse(rex("session", "inspect", target, "--json"));
  const window = block
    ? session.windows.find(w => w.layers.some(layer => layer.blocks.some(pane => pane.block_id === block)))
    : session.windows.find(w => w.window_id === session.active_window_id);
  if (!window) throw new Error("The target pane is not in a Rex tab");
  const tiled = window.layers.find(layer => layer.kind === "tiled")?.layout;
  if (!tiled) throw new Error("The target tab has no tiled Rex layout");
  const { anchor, direction } = previewSplit(tiled);
  const created = JSON.parse(rex("split", "-s", session.session_id, "-b", anchor, `--split=${direction}`,
    "--focus=false", "--label", "Preview", "-c", process.cwd(), "--shell=none", "--json", "--",
    "/usr/bin/env", `PATH=${process.env.PATH ?? "/usr/bin:/bin"}`, ...command));
  if (window.zoomed_block_id) rex("zoom", "-s", session.session_id, window.zoomed_block_id, "--off");
  console.log(created.block_ids[0]);
}

if (import.meta.main) {
  try { main(); } catch (error) {
    console.error(`rex-preview: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
