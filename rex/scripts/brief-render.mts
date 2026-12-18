import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

const clean = (text: string) => text.replace(/\r\n/g, "\n").replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
const heading = /^#{1,6} /;
const formatLine = (line: string) =>
  heading.test(line) ? "\x1b[1;36m" + line.replace(heading, "") + "\x1b[0m" : line.replace(/^(-|\*) /, "• ");

export function formatBrief(markdown: string): string {
  return clean(markdown).trim().split("\n").map(formatLine).join("\n");
}

const signature = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

function readPng(file: string): Buffer | undefined {
  try {
    const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.size < 24 || stat.size > 4 * 1024 * 1024) return;
      const png = readFileSync(fd);
      if (png.length >= 24 && png.subarray(0, 16).equals(signature)) return png;
    } finally {
      closeSync(fd);
    }
  } catch { /* The alt text remains in the document. */ }
}

const imageLine = /^ {0,3}!\[([^\]\n]*)\]\((?:<([^>\n]+)>|([^\s)]+))\)\s*$/;
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const wide = /[\u1100-\u115f\u2329\u232a\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff01-\uff60\uffe0-\uffe6\u{17000}-\u{18fff}\u{1b000}-\u{1b2ff}\u{20000}-\u{3fffd}]|\p{Emoji_Presentation}|\uFE0F/u;

function wrap(line: string, columns: number): string[] {
  const rows: string[] = [];
  let text = "";
  let used = 0;
  for (const { segment } of segmenter.segment(line.replace(/\t/g, "    "))) {
    const width = wide.test(segment) ? 2 : /^\p{Mark}+$/u.test(segment) ? 0 : 1;
    if (used > 0 && used + width > columns) {
      rows.push(text);
      text = "";
      used = 0;
    }
    text += width <= columns ? segment : " ";
    used += Math.min(width, columns);
  }
  rows.push(text);
  return rows;
}

type Item =
  | { kind: "text"; row: number; text: string }
  | { kind: "image"; row: number; rows: number; columns: number; pixels: number; png: Buffer; id: number };

export interface BriefBody {
  items: Item[];
  rows: number;
}

/** One document coordinate system for text and images, independent of the visible terminal rows. */
export function renderBriefBody(markdown: string, columns: number, viewportRows: number, directory?: string): BriefBody {
  const items: Item[] = [];
  let row = 0;
  let id = 0;
  let fence: string | undefined;
  const addText = (text: string, style?: string) => {
    for (const part of wrap(text, Math.max(1, columns))) {
      items.push({ kind: "text", row: row++, text: style ? style + part + "\x1b[0m" : part });
    }
  };
  for (const line of clean(markdown).trimEnd().split("\n")) {
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (marker && !fence) {
      fence = marker[1]!;
      addText(line);
      continue;
    }
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = undefined;
      addText(line);
      continue;
    }
    const image = imageLine.exec(line);
    if (!image) {
      if (heading.test(line)) addText(line.replace(heading, ""), "\x1b[1;36m");
      else addText(formatLine(line));
      continue;
    }
    const file = image[2] ?? image[3]!;
    const remote = /^(?:[A-Za-z][A-Za-z0-9+.-]*:|\/\/)/.test(file);
    const path = isAbsolute(file) ? file : directory && resolve(directory, file);
    const png = path && !remote && viewportRows >= 4 ? readPng(path) : undefined;
    const width = png?.readUInt32BE(16) ?? 0;
    const height = png?.readUInt32BE(20) ?? 0;
    if (png && width > 0 && height > 0 && width * height <= 16_000_000) {
      // Rex terminal cells are approximately twice as tall as they are wide.
      const rows = Math.max(1, Math.min(Math.floor(viewportRows / 2), Math.round(columns * height / (2 * width))));
      const imageColumns = Math.max(1, Math.min(columns, Math.round(rows * 2 * width / height)));
      items.push({ kind: "image", row, rows, columns: imageColumns, pixels: height, png, id: ++id });
      row += rows;
    }
    if (image[1] || !png) addText(image[1] || "画像");
  }
  return { items, rows: row };
}

export interface ScrollBar {
  column: number;
  row: number;
  rows: number;
  thumb: number;
  thumbRows: number;
  maxTop: number;
}

export function scrollBar(column: number, row: number, rows: number, total: number, top: number): ScrollBar | undefined {
  if (column < 12 || rows < 2 || total <= rows) return;
  const maxTop = total - rows;
  const thumbRows = Math.max(1, Math.min(rows - 1, Math.round(rows * rows / total)));
  return { column, row, rows, thumbRows, maxTop, thumb: Math.round(top / maxTop * (rows - thumbRows)) };
}

export function scrollTopAt(bar: ScrollBar, row: number, grip: number): number {
  const travel = bar.rows - bar.thumbRows;
  const position = Math.max(0, Math.min(travel, row - bar.row - grip));
  return Math.round(position / travel * bar.maxTop);
}

const at = (row: number, column = 1) => "\x1b[" + row + ";" + column + "H";
const kitty = (command: string, data = "") => "\x1b_G" + command + ";" + data + "\x1b\\";
type Figure = { png: Buffer; row: number; controls: string };

export class BriefScreen {
  private text = new Map<number, string>();
  private bar = new Map<number, {column: number; glyph: string}>();
  private shown = new Map<number, Figure>();
  private uploaded = new Map<number, Buffer>();
  private body?: BriefBody;

  draw(body: BriefBody, top: number, rows: number, firstRow: number, extra = new Map<number, string>(), scroll?: ScrollBar): string {
    const text = new Map(extra);
    const shown = new Map<number, Figure>();
    for (const item of body.items) {
      if (item.row >= top + rows) break;
      if (item.kind === "text") {
        if (item.row >= top && item.text) text.set(firstRow + item.row - top, item.text);
        continue;
      }
      const start = Math.max(top, item.row);
      const end = Math.min(top + rows, item.row + item.rows);
      if (start >= end) continue;
      const y = Math.min(item.pixels - 1, Math.floor((start - item.row) * item.pixels / item.rows));
      const h = Math.max(1, Math.ceil((end - item.row) * item.pixels / item.rows) - y);
      const crop = start === item.row && end === item.row + item.rows ? "" : ",y=" + y + ",h=" + h;
      const controls = "i=" + item.id + ",p=1,q=2,C=1,c=" + item.columns + ",r=" + (end - start) + crop;
      shown.set(item.id, { png: item.png, row: firstRow + start - top, controls });
    }

    const output: string[] = [];
    const layoutChanged = this.body !== body;
    if (layoutChanged) {
      const used = new Set(body.items.flatMap(item => item.kind === "image" ? [item.id] : []));
      for (const id of this.uploaded.keys()) {
        if (used.has(id)) continue;
        output.push(kitty("a=d,d=I,i=" + id + ",q=2"));
        this.uploaded.delete(id);
        this.shown.delete(id);
      }
      this.body = body;
    }
    for (const id of this.shown.keys()) {
      if (!shown.has(id)) output.push(kitty("a=d,d=i,i=" + id + ",p=1,q=2"));
    }
    const bar = new Map<number, {column: number; glyph: string}>();
    if (scroll) {
      for (let offset = 0; offset < scroll.rows; offset++) {
        const thumb = offset >= scroll.thumb && offset < scroll.thumb + scroll.thumbRows;
        bar.set(scroll.row + offset, {column: scroll.column, glyph: thumb ? "\x1b[36m┃\x1b[0m" : "\x1b[2m│\x1b[0m"});
      }
    }
    const lastRow = Math.max(firstRow + rows - 1, ...extra.keys());
    for (const row of new Set([...this.text.keys(), ...text.keys(), ...this.bar.keys(), ...bar.keys()])) {
      if (row > lastRow) continue;
      const line = text.get(row);
      const before = this.bar.get(row);
      const after = bar.get(row);
      const clearRow = layoutChanged || this.text.get(row) !== line || (before && before.column !== after?.column);
      if (clearRow) {
        output.push(at(row) + "\x1b[2K" + (line ?? ""));
      }
      if (after && (clearRow || before?.glyph !== after.glyph)) output.push(at(row, after.column) + after.glyph);
    }
    for (const [id, figure] of shown) {
      const previous = this.shown.get(id);
      if (!this.uploaded.get(id)?.equals(figure.png)) {
        // Transmit just once. Give the first placement the same ID used by later a=p updates.
        const data = figure.png.toString("base64");
        output.push(at(figure.row));
        for (let offset = 0; offset < data.length; offset += 4096) {
          const more = Number(offset + 4096 < data.length);
          const header = offset === 0 ? "a=T,f=100," + figure.controls + "," : "";
          output.push(kitty(header + "m=" + more, data.slice(offset, offset + 4096)));
        }
        this.uploaded.set(id, figure.png);
      } else if (layoutChanged || previous?.row !== figure.row || previous.controls !== figure.controls) {
        output.push(at(figure.row) + kitty("a=p," + figure.controls));
      }
    }
    this.text = text;
    this.bar = bar;
    this.shown = shown;
    return output.length ? "\x1b[?2026h" + output.join("") + "\x1b[?2026l" : "";
  }

  clear(): string {
    return [...this.uploaded.keys()].map(id => kitty("a=d,d=I,i=" + id + ",q=2")).join("");
  }
}
