#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, constants, fstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, watch, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { previewFileCommand } from "./preview.mts";
import { statePath } from "./registry.mts";

const usage = [
  "rex-brief [--block BLOCK] open | update < brief.md | close",
  "rex-brief [--block BLOCK] checkpoint < checkpoint.md | log",
  "rex-brief [--block BLOCK] review FILE | review-close",
].join("\n");
const title = "AI 作業サマリー";
const reviewTitle = "確認用プレビュー";
const checkpointPattern = /^checkpoint-(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)_[0-9a-f-]+\.md$/;
const actions = [
  { label: "差分を説明", draft: "今回の変更点を、人が読めるように短く説明して。" },
  { label: "テストを再実行", draft: "今回の変更に関係するテストを再実行し、結果を要約して。" },
  { label: "次の作業を確認", draft: "いまの進捗を確認し、次にやることを短く教えて。" },
];
const buttonWidth = (label: string) => 4 + label.length * 2;
const minColumns = Math.max(...actions.map(action => buttonWidth(action.label)));

export function draftForClick(button: string, column: number, row: number, kind: string): string | undefined {
  const action = actions[row - 2];
  if (button === "0" && kind === "M" && action && column >= 1 && column <= buttonWidth(action.label)) {
    return action.draft;
  }
}

export function formatBrief(markdown: string): string {
  return markdown.replace(/\r\n/g, "\n").replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "").trim().split("\n").map(line => {
    if (/^#{1,6} /.test(line)) return `\x1b[1;36m${line.replace(/^#{1,6} /, "")}\x1b[0m`;
    return line.replace(/^(-|\*) /, "• ");
  }).join("\n");
}

const clearImage = "\x1b_Ga=d,d=I,i=1,q=2\x1b\\";
const pngSignature = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

function readPng(file: string): Buffer | undefined {
  try {
    const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.size < 24 || stat.size > 4 * 1024 * 1024) return;
      const png = readFileSync(fd);
      if (png.length >= 24 && png.subarray(0, 16).equals(pngSignature)) return png;
    } finally {
      closeSync(fd);
    }
  } catch { /* Keep the caption when the file is unavailable. */ }
}

export function renderBriefBody(markdown: string, columns: number, rows: number) {
  const source = markdown.trimEnd();
  const match = source.match(/(?:^|\n)!\[([^\]\r\n]*)\]\((?:<([^>\r\n]+)>|([^\s)]+))\)$/);
  const text = formatBrief(match ? source.slice(0, match.index) + "\n" + (match[1] || "画像") : source);
  const file = match?.[2] ?? match?.[3];
  const fallback = { text, imageRows: 0, graphics: "" };
  if (!file || !isAbsolute(file) || rows < 4) return fallback;
  const png = readPng(file);
  if (!png) return fallback;
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (!width || !height || width * height > 16_000_000) return fallback;

  // Rex's typical terminal cell is twice as tall as it is wide.
  const imageRows = Math.max(1, Math.min(Math.floor(rows / 2), Math.round(columns * height / (2 * width))));
  const imageColumns = Math.max(1, Math.min(columns, Math.round(imageRows * 2 * width / height)));
  const data = png.toString("base64");
  let graphics = "";
  for (let offset = 0; offset < data.length; offset += 4096) {
    const more = Number(offset + 4096 < data.length);
    const header = offset === 0 ? "a=T,f=100,i=1,q=2,C=1,c=" + imageColumns + ",r=" + imageRows + "," : "";
    graphics += "\x1b_G" + header + "m=" + more + ";" + data.slice(offset, offset + 4096) + "\x1b\\";
  }
  return { text, imageRows, graphics };
}

function sendDraft(block: string, draft: string): string {
  const rex = (...args: string[]) => execFileSync("rex", ["--autostart=false", ...args], { encoding: "utf8" });
  const processInfo = JSON.parse(rex("block", "call", "-b", block, "process")).foreground;
  const programs = [processInfo?.name, processInfo?.invoked_path, processInfo?.argv0];
  if (!programs.some(program => program && /^(codex|claude)(\.exe)?$/i.test(basename(program)))) {
    return "左のペインで Codex または Claude を開いてください。";
  }
  rex("send", "-b", block, draft);
  try { rex("focus", "-s", block, block); } catch { /* The draft is already in the target pane. */ }
  return "下書きを入れました。左のペインで Enter を押すと送信します。";
}

function checkpointFiles(directory: string): string[] {
  return readdirSync(directory).filter(name => checkpointPattern.test(name)).sort();
}

function checkpointMarkdown(directory: string, name: string): string {
  const timestamp = checkpointPattern.exec(name)![1];
  const date = new Date(timestamp).toLocaleString("ja-JP", { hour12: false });
  return "## " + date + "\n\n" + readFileSync(join(directory, name), "utf8").trimEnd();
}

function watchBrief(file: string, block: string) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("The summary viewer needs a Rex terminal");
  const directory = dirname(file);
  let shown: string | undefined;
  let checkpoints: string[] = [];
  let selected: string | undefined;
  let status = "右で選択し、左のペインで Enter を押すと送信します。";
  let hasImage = false;
  const toggleLabel = () => selected ? "最新サマリー" : "作業ログ " + checkpoints.length;
  const buttonsVisible = () => (process.stdout.columns ?? 80) >= minColumns && (process.stdout.rows ?? 24) >= 8;
  function draw() {
    const showButtons = buttonsVisible();
    const firstRow = showButtons ? 7 : 1;
    const rows = process.stdout.rows ?? 24;
    const markdown = selected ? checkpointMarkdown(directory, selected) : shown ?? "";
    const { text, imageRows, graphics } = renderBriefBody(markdown, process.stdout.columns ?? 80, rows - firstRow + 1);
    const body = text.replace(/\n/g, "\r\n");
    const navigation = selected ? (checkpoints.indexOf(selected) + 1) + "/" + checkpoints.length + "   ← 前へ   → 次へ" : status;
    const controls = showButtons ? ["\x1b[1mアクション\x1b[0m",
      ...actions.map(({ label }) => "\x1b[1;36m[ " + label + " ]\x1b[0m"),
      "\x1b[1;36m[ " + toggleLabel() + " ]\x1b[0m", navigation].join("\r\n") : "";
    const reset = (hasImage ? clearImage : "") + "\x1b[r\x1b[2J\x1b[H";
    hasImage = imageRows > 0;
    if (!hasImage && !showButtons) {
      process.stdout.write(reset + body + "\r\n");
      return;
    }
    const margins = "\x1b[" + firstRow + ";" + (rows - imageRows) + "r\x1b[" + firstRow + ";1H";
    // Save the position after the caption before resetting the scroll margins.
    const end = hasImage ? "\r\n\x1b7\x1b[r\x1b8" + graphics : "\x1b[r";
    process.stdout.write(reset + controls + margins + body + end);
  }
  function render() {
    const body = readFileSync(file, "utf8");
    const entries = checkpointFiles(directory);
    if (body === shown && entries.length === checkpoints.length) return;
    shown = body;
    checkpoints = entries;
    draw();
  }
  const watcher = watch(directory, (_, name) => {
    if (name === null || name === basename(file) || checkpointPattern.test(name)) render();
  });
  process.stdout.on("resize", draw);
  process.stdin.setRawMode(true);
  process.stdout.write("\x1b[?1000h\x1b[?1006h");
  let pending = "";
  function handleInput(chunk: Buffer) {
    const input = pending + chunk.toString("latin1");
    let consumed = 0;
    for (const match of input.matchAll(/\x1b(?:\[<(\d+);(\d+);(\d+)([Mm])|(?:\[|O)([CD]))|\t/g)) {
      consumed = (match.index ?? 0) + match[0].length;
      const [, button, x, y, kind, arrow] = match;
      const column = Number(x);
      const row = Number(y);
      if (match[0] === "\t" || (buttonsVisible() && button === "0" && kind === "M" &&
          row === 5 && column >= 1 && column <= buttonWidth(toggleLabel()))) {
        selected = selected ? undefined : checkpoints.at(-1);
        draw();
        continue;
      }
      if (selected && arrow) {
        const index = checkpoints.indexOf(selected) + (arrow === "D" ? -1 : 1);
        selected = checkpoints[index] ?? selected;
        draw();
        continue;
      }
      const draft = draftForClick(button, column, row, kind);
      if (!draft || !buttonsVisible()) continue;
      try { status = sendDraft(block, draft); } catch { status = "下書きを送れませんでした。左のペインを確認してください。"; }
      draw();
    }
    const tail = input.lastIndexOf("\x1b");
    pending = tail >= consumed && input.length - tail < 32 ? input.slice(tail) : "";
  }
  process.stdin.on("data", handleInput);
  const stop = () => {
    watcher.close();
    process.stdout.off("resize", draw);
    process.stdout.write((hasImage ? clearImage : "") + "\x1b[?1000l\x1b[?1006l");
    process.stdin.off("data", handleInput);
    process.stdin.setRawMode(false);
    process.stdin.pause();
  };
  process.once("SIGTERM", stop);
  process.once("SIGHUP", stop);
  render();
}

function saveBrief(file: string, content: string) {
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, content, { flag: "wx", mode: 0o600 });
    renameSync(temp, file);
  } finally {
    rmSync(temp, { force: true });
  }
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    block: { type: "string", short: "b" }, help: { type: "boolean", short: "h" },
  } });
  const [action, file, target] = positionals;
  if (values.help || !action) return console.log(usage);
  if (action === "watch" && file && target) return watchBrief(file, target);
  if (target || (action === "review" ? !file : file ||
      !["open", "update", "close", "checkpoint", "log", "review-close"].includes(action))) throw new Error(usage);
  const media = action === "review" ? previewFileCommand(file) : undefined;
  const block = values.block ?? process.env.REX_BLOCK;
  if (!block || !/^block:[0-9a-f-]{36}$/i.test(block)) {
    throw new Error("Run from the AI pane or pass --block with its full ID");
  }
  const directory = join(dirname(statePath()), "briefs", block.slice("block:".length));
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const brief = join(directory, "brief.md");
  const env = { ...process.env, REX_BLOCK: block };
  delete env.REX_SESSION;
  const helper = fileURLToPath(new URL("./pane.mts", import.meta.url));
  const pane = (args: string[], quiet = false) => execFileSync(process.execPath, [helper, ...args], {
    cwd: directory, env, stdio: quiet ? ["ignore", "ignore", "inherit"] : "inherit",
  });

  if (action === "log") {
    for (const name of checkpointFiles(directory)) process.stdout.write(checkpointMarkdown(directory, name) + "\n\n");
    return;
  }
  if (action === "close" || action === "review-close") {
    pane(["close", action === "close" ? title : reviewTitle]);
    return;
  }
  if (action === "update" || action === "checkpoint") {
    if (process.stdin.isTTY) throw new Error("Pass Markdown on stdin");
    const markdown = readFileSync(0, "utf8");
    if (!markdown.trim()) throw new Error("The Markdown is empty");
    const destination = action === "update" ? brief :
      join(directory, "checkpoint-" + new Date().toISOString() + "_" + randomUUID() + ".md");
    saveBrief(destination, markdown);
  }
  if (action !== "update") {
    try {
      writeFileSync(brief, `# ${title}\n\n作業内容が更新されると、ここに表示されます。\n`, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    }
  }

  pane(["run", title, "--preview", "--interactive", "--",
    process.execPath, fileURLToPath(import.meta.url), "watch", brief, block], Boolean(media));
  if (media) {
    // An image may have changed on disk even when its path is the same.
    pane(["run", reviewTitle, "--preview", "--interactive", "--",
      "/usr/bin/env", "REX_REVIEW_REVISION=" + randomUUID(), ...media]);
  }
}

if (import.meta.main) {
  try { main(); } catch (error) {
    console.error(`rex-brief: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
