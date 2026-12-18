#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, watch, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { previewFileCommand } from "./preview.mts";
import { statePath } from "./registry.mts";
import { BriefScreen, renderBriefBody, scrollBar, scrollTopAt, type BriefBody, type ScrollBar } from "./brief-render.mts";

const usage = [
  "rex-brief [--block BLOCK] open [FILE.md] | update < brief.md | close",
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

function watchBrief(file: string, block: string, live: boolean) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("The summary viewer needs a Rex terminal");
  const directory = dirname(file);
  let shown: string | undefined;
  let checkpoints: string[] = [];
  let selected: string | undefined;
  let status = "右で選択し、左のペインで Enter を押すと送信します。";
  const screen = new BriefScreen();
  let top = 0;
  let maxTop = 0;
  let pageRows = 1;
  let bar: ScrollBar | undefined;
  let grip: number | undefined;
  let layout: { markdown: string; columns: number; rows: number; body: BriefBody } | undefined;
  const toggleLabel = () => selected ? "最新サマリー" : "作業ログ " + checkpoints.length;
  const buttonsVisible = () => live && (process.stdout.columns ?? 80) >= minColumns && (process.stdout.rows ?? 24) >= 8;
  function draw() {
    const showButtons = buttonsVisible();
    const firstRow = showButtons ? 7 : 1;
    const rows = process.stdout.rows ?? 24;
    const columns = process.stdout.columns ?? 80;
    const markdown = selected ? checkpointMarkdown(directory, selected) : shown ?? "";
    const available = Math.max(1, rows - firstRow + 1);
    if (layout?.markdown !== markdown || layout.columns !== columns || layout.rows !== available) {
      let body = renderBriefBody(markdown, columns, available, directory);
      if (scrollBar(columns, firstRow, available - 1, body.rows, 0) && body.rows > available) {
        body = renderBriefBody(markdown, columns - 2, available, directory);
      }
      layout = { markdown, columns, rows: available, body };
    }
    const body = layout.body;
    const scrollable = available > 1 && body.rows > available;
    pageRows = available - Number(scrollable);
    maxTop = Math.max(0, body.rows - pageRows);
    top = Math.max(0, Math.min(top, maxTop));
    bar = scrollable ? scrollBar(columns, firstRow, pageRows, body.rows, top) : undefined;
    const navigation = selected ? (checkpoints.indexOf(selected) + 1) + "/" + checkpoints.length + "   ← 前へ   → 次へ" : status;
    const controls = showButtons ? ["\x1b[1mアクション\x1b[0m",
      ...actions.map(({ label }) => "\x1b[1;36m[ " + label + " ]\x1b[0m"),
      "\x1b[1;36m[ " + toggleLabel() + " ]\x1b[0m", navigation] : [];
    const extra = new Map(controls.map((control, index) => [index + 1, control]));
    const position = (top + 1) + "–" + (top + pageRows) + "/" + body.rows;
    const hint = columns >= 36 ? "↑↓ / PgUp PgDn  " + position : position.slice(0, columns);
    if (scrollable) extra.set(rows, "\x1b[2m" + hint + "\x1b[0m");
    const output = screen.draw(body, top, pageRows, firstRow, extra, bar);
    if (output) process.stdout.write(output);
  }
  function render() {
    let body: string;
    try {
      body = readFileSync(file, "utf8");
    } catch (error) {
      if (shown !== undefined && (error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    const entries = live ? checkpointFiles(directory) : [];
    if (body === shown && entries.length === checkpoints.length) return;
    shown = body;
    checkpoints = entries;
    draw();
  }
  const watcher = watch(directory, (_, name) => {
    if (name === null || name === basename(file) || (live && checkpointPattern.test(name))) render();
  });
  process.stdout.on("resize", draw);
  process.stdin.setRawMode(true);
  process.stdout.write("\x1b[?1049h\x1b[2J\x1b[?25l\x1b[?1002h\x1b[?1006h");
  let pending = "";
  function handleInput(chunk: Buffer) {
    const input = pending + chunk.toString("latin1");
    let consumed = 0;
    for (const match of input.matchAll(/\x1b(?:\[<(\d+);(\d+);(\d+)([Mm])|(?:\[|O)([A-DHF])|\[([1564])~)|\t/g)) {
      consumed = (match.index ?? 0) + match[0].length;
      const [, button, x, y, kind, arrow, page] = match;
      const column = Number(x);
      const row = Number(y);
      if (kind === "m") grip = undefined;
      if (bar && button === "0" && kind === "M" && column === bar.column &&
          row >= bar.row && row < bar.row + bar.rows) {
        const offset = row - bar.row - bar.thumb;
        grip = offset >= 0 && offset < bar.thumbRows ? offset : Math.floor(bar.thumbRows / 2);
        if (offset !== grip) {
          top = scrollTopAt(bar, row, grip);
          draw();
        }
        continue;
      }
      if (bar && grip !== undefined && button === "32" && kind === "M") {
        const next = scrollTopAt(bar, row, grip);
        if (next !== top) {
          top = next;
          draw();
        }
        continue;
      }
      if (live && (match[0] === "\t" || (buttonsVisible() && button === "0" && kind === "M" &&
          row === 5 && column >= 1 && column <= buttonWidth(toggleLabel())))) {
        selected = selected ? undefined : checkpoints.at(-1);
        top = 0;
        draw();
        continue;
      }
      if (selected && (arrow === "C" || arrow === "D")) {
        const index = checkpoints.indexOf(selected) + (arrow === "D" ? -1 : 1);
        selected = checkpoints[index] ?? selected;
        top = 0;
        draw();
        continue;
      }
      const wheel = kind === "M" ? Number(button) & 67 : 0;
      const step = arrow === "A" || wheel === 64 ? -3 : arrow === "B" || wheel === 65 ? 3 : 0;
      const destination = arrow === "H" || page === "1" ? 0 : arrow === "F" || page === "4" ? maxTop :
        page === "5" ? top - pageRows : page === "6" ? top + pageRows : top + step;
      const next = Math.max(0, Math.min(destination, maxTop));
      if (next !== top) {
        top = next;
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
    process.stdout.write(screen.clear() + "\x1b[?1002l\x1b[?1006l\x1b[?25h\x1b[?1049l");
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
  if ((action === "watch" || action === "document") && file && target) return watchBrief(file, target, action === "watch");
  if (target || (action === "review" ? !file : action === "open" ? false : file ||
      !["update", "close", "checkpoint", "log", "review-close"].includes(action))) throw new Error(usage);
  const document = action === "open" && file ? resolve(file) : undefined;
  if (document && !statSync(document, { throwIfNoEntry: false })?.isFile()) {
    throw new Error("Markdown file not found: " + document);
  }
  const media = action === "review" ? previewFileCommand(file!) : undefined;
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
  if (action !== "update" && !document) {
    try {
      writeFileSync(brief, `# ${title}\n\n作業内容が更新されると、ここに表示されます。\n`, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    }
  }

  pane(["run", title, "--preview", "--interactive", "--",
    process.execPath, fileURLToPath(import.meta.url), document ? "document" : "watch", document ?? brief, block], Boolean(media));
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
