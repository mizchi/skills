import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {select, type Entry} from "./registry.mts";
import { previewSplit } from "./preview.mts";
import { draftForClick, formatBrief, renderBriefBody } from "./brief.mts";

const window = (id: string, focus: string, ...ids: string[]) => ({
  window_id: id, focused_block_id: focus, layers: [{blocks: ids.map(block_id => ({block_id}))}],
});
const saved: Entry = {anchor:"editor", block:"monitor", token:"token", command:"{}", revision:1, finished:0};
const other = window("other", "shell", "shell");
const view = {active_window_id:"other", windows:[window("project", "editor", "editor", "monitor"), other]};

test("a stale block can reuse the managed pane in a background tab", () => {
  assert.deepEqual(select(view, "closed", [saved]), {anchor:"editor", entry:saved});
});
test("a live editor in another tab gets its own pane", () => {
  assert.deepEqual(select(view, "shell", [saved]), {anchor:"shell"});
});
test("use the surviving editor after its side pane closes", () => {
  assert.deepEqual(select({...view, windows:[window("project", "editor", "editor"), other]}, "closed", [saved]),
    {anchor:"editor"});
});
test("first use without a block starts at the active tab", () => {
  assert.deepEqual(select(view, undefined, []), {anchor:"shell"});
});

test("a preview splits to the right of a single pane", () => {
  assert.deepEqual(previewSplit({ block_id: "editor" }), { anchor: "editor", direction: "right" });
});

test("a preview splits above the upper-right pane in a nested layout", () => {
  const layout = { split: {
    direction: "horizontal", before: { block_id: "editor" },
    after: { split: {
      direction: "vertical", before: { block_id: "right-top" }, after: { block_id: "right-bottom" },
    } },
  } };
  assert.deepEqual(previewSplit(layout), { anchor: "right-top", direction: "above" });
});

test("a preview adds a right half to the top pane of a stacked layout", () => {
  const layout = { split: {
    direction: "vertical", before: { block_id: "top" }, after: { block_id: "bottom" },
  } };
  assert.deepEqual(previewSplit(layout), { anchor: "top", direction: "right" });
});

test("a brief formats headings and bullets without replaying terminal input", () => {
  const markdown = "# 作業サマリー\r\n- 確認済み\n\x1b[2J";
  assert.equal(formatBrief(markdown), "\x1b[1;36m作業サマリー\x1b[0m\n• 確認済み\n[2J");
});

test("only a left press inside a brief button chooses a draft", () => {
  assert.match(draftForClick("0", 4, 2, "M") ?? "", /変更点/);
  assert.match(draftForClick("0", 4, 3, "M") ?? "", /テスト/);
  assert.equal(draftForClick("0", 4, 3, "m"), undefined);
  assert.equal(draftForClick("2", 4, 3, "M"), undefined);
  assert.equal(draftForClick("0", 30, 3, "M"), undefined);
  assert.equal(draftForClick("0", 4, 5, "M"), undefined);
});

test("a brief reserves space for a local PNG below the summary", () => {
  const directory = mkdtempSync(join(tmpdir(), "rex-brief-test-"));
  try {
    const file = join(directory, "a chart.png");
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAioAAAAASUVORK5CYII=";
    writeFileSync(file, Buffer.from(png, "base64"));
    const markdown = `# Summary\n\n![Workflow](<${file}>)\n`;
    const body = renderBriefBody(markdown, 80, 24);
    assert.equal(body.text, formatBrief("# Summary\n\nWorkflow"));
    assert.match(body.graphics, /\x1b_Ga=T,f=100,i=1,/);
    assert.ok(body.graphics.includes(png));
    assert.ok(body.imageRows > 0 && body.imageRows < 24);
    assert.equal(renderBriefBody(markdown, 80, 3).graphics, "");
    rmSync(file);
    assert.match(renderBriefBody(markdown, 80, 24).text, /Workflow/);
    assert.equal(renderBriefBody(markdown, 80, 24).graphics, "");
    assert.equal(renderBriefBody("![Workflow](https://example.com/chart.png)", 80, 24).graphics, "");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
