import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {select, type Entry} from "./registry.mts";
import { previewSplit } from "./preview.mts";
import { draftForClick } from "./brief.mts";
import { BriefScreen, formatBrief, renderBriefBody, scrollBar, scrollTopAt } from "./brief-render.mts";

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

test("a brief lays out local PNGs in Markdown order, including relative paths", () => {
  const directory = mkdtempSync(join(tmpdir(), "rex-brief-test-"));
  try {
    const file = join(directory, "a chart.png");
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAioAAAAASUVORK5CYII=";
    writeFileSync(file, Buffer.from(png, "base64"));
    const markdown = "# Summary\n![Workflow](<a chart.png>)\nTranscript\n![Next](<a chart.png>)\nEnd";
    const body = renderBriefBody(markdown, 80, 24, directory);
    assert.deepEqual(body.items.map(item => item.kind === "image" ? `image:${item.id}` : item.text), [
      formatBrief("# Summary"), "image:1", "Workflow", "Transcript", "image:2", "Next", "End",
    ]);
    assert.ok(body.items[3]!.row > body.items[1]!.row);
    const screen = new BriefScreen();
    const first = screen.draw(body, 0, 3, 1);
    assert.match(first, /\x1b\[2;1H\x1b_Ga=T,f=100,i=1,p=1,/);
    assert.ok(first.includes(png));
    assert.doesNotMatch(first, /Transcript|i=2/);
    const scrolled = screen.draw(body, 2, 3, 1);
    assert.match(scrolled, /\x1b\[1;1H\x1b_Ga=p,i=1,p=1,.*r=3,y=0,h=1/);
    assert.doesNotMatch(scrolled, /a=T|a=d,d=I|\x1b\[2J/, "scrolling must keep the uploaded PNG and the screen");
    assert.equal(screen.draw(body, 2, 3, 1), "");
    const later = screen.draw(body, body.items[3]!.row, 24, 1);
    assert.match(later, /a=d,d=i,i=1,p=1/);
    assert.match(later, /a=T,f=100,i=2,p=1/);
    assert.ok(later.indexOf("Transcript") < later.indexOf("\x1b_Ga=T"));
    assert.match(later, /End/);
    const back = screen.draw(body, 0, 3, 1);
    assert.match(back, /a=p,i=1,p=1/);
    assert.doesNotMatch(back, /a=T|a=d,d=I/);
    assert.match(screen.clear(), /a=d,d=I,i=1/);
    assert.equal(renderBriefBody(markdown, 80, 3, directory).items.some(item => item.kind === "image"), false);
    rmSync(file);
    assert.ok(renderBriefBody(markdown, 80, 24, directory).items.some(item => item.kind === "text" && item.text === "Workflow"));
    assert.equal(renderBriefBody("![Workflow](https://example.com/chart.png)", 80, 24, directory).items.some(
      item => item.kind === "image"
    ), false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Japanese wraps by cells and fenced image syntax stays literal", () => {
  const body = renderBriefBody("日本語の字幕\n\n~~~md\n![example](demo.png)\n~~~", 8, 24);
  assert.deepEqual(body.items.slice(0, 3), [
    { kind: "text", row: 0, text: "日本語の" },
    { kind: "text", row: 1, text: "字幕" },
    { kind: "text", row: 2, text: "" },
  ]);
  assert.ok(body.items.some(item => item.kind === "text" && item.text.startsWith("![ex")));
});

test("the scrollbar tracks the visible fraction and its endpoints are clickable", () => {
  const start = scrollBar(50, 3, 10, 40, 0)!;
  assert.deepEqual(start, { column: 50, row: 3, rows: 10, thumb: 0, thumbRows: 3, maxTop: 30 });
  assert.equal(scrollBar(50, 3, 10, 40, 30)?.thumb, 7);
  assert.equal(scrollTopAt(start, 3, 0), 0);
  assert.equal(scrollTopAt(start, 12, 1), 30);
  assert.equal(scrollBar(50, 3, 10, 10, 0), undefined);
  const screen = new BriefScreen();
  const body = renderBriefBody("One\nTwo", 48, 10);
  const first = screen.draw(body, 0, 10, 3, new Map(), start);
  assert.match(first, /\x1b\[3;50H\x1b\[36m┃/);
  assert.match(first, /\x1b\[12;50H\x1b\[2m│/);
  const end = screen.draw(body, 0, 10, 3, new Map(), scrollBar(50, 3, 10, 40, 30));
  assert.match(end, /\x1b\[12;50H\x1b\[36m┃/);
  assert.doesNotMatch(end, /One|Two|\x1b\[2K/);
});
