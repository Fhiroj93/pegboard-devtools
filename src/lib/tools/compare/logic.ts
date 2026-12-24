import { printAll } from "@/lib/json/print";
import { scan } from "@/lib/json/scan";
import { diff } from "@/lib/text/diff";

export interface CompareQuestion {
  before: string;
  after: string;
  ignoreSpace: boolean;
  ignoreCase: boolean;
  /** Both sides are formatted and their keys sorted first. */
  asJson: boolean;
}

/** A piece of a line. Marked pieces are the ones that changed. */
export type Part = readonly [text: string, marked: boolean];

export interface Row {
  kind: "same" | "changed" | "removed" | "added";
  /** Line numbers, from 1. Zero when the line is only on the other side. */
  left: number;
  right: number;
  before: readonly Part[];
  after: readonly Part[];
}

export interface CompareAnswer {
  rows: Row[];
  added: number;
  removed: number;
  /** Set when "as JSON" was asked for and one side is not JSON. */
  notJson?: "left" | "right";
}

/** Longer lines are compared as a whole. */
const LONGEST = 2000;
const wordsIn = (line: string) => line.match(/[\p{L}\p{N}\p{M}_]+|\s+|./gu) ?? [];

function markWords(before: string, after: string, key: (item: string) => string): [Part[], Part[]] {
  if (before.length > LONGEST || after.length > LONGEST) return [[[before, true]], [[after, true]]];
  const [a, b] = [wordsIn(before), wordsIn(after)];
  const sides: [Part[], Part[]] = [[], []];
  const add = (side: 0 | 1, text: string, marked: boolean) => {
    const last = sides[side].at(-1);
    if (last && last[1] === marked) sides[side][sides[side].length - 1] = [last[0] + text, marked];
    else sides[side].push([text, marked]);
  };
  let [x, y] = [0, 0];
  let same = 0;
  for (const edit of diff(a, b, key)) {
    if (edit === "same") {
      if (/\S/.test(a[x])) same += a[x].length;
      add(0, a[x++], false);
      add(1, b[y++], false);
    } else if (edit === "removed") add(0, a[x++], true);
    else add(1, b[y++], true);
  }
  // Two lines with nearly nothing in common are two different lines. Marking single letters in them only confuses.
  return same * 5 < Math.min(before.trim().length, after.trim().length) ? [[[before, true]], [[after, true]]] : sides;
}

const splitLines = (text: string) => (text ? text.replace(/\r\n?/g, "\n").split("\n") : []);
const tidyJson = (text: string) => {
  const { value } = scan(text);
  return value ? printAll(value, { indent: "  ", sort: true }) : null;
};

export function compare({ before, after, ignoreSpace, ignoreCase, asJson }: CompareQuestion): CompareAnswer {
  const left = asJson ? tidyJson(before) : before;
  const right = asJson ? tidyJson(after) : after;
  if (left === null || right === null) return { rows: [], added: 0, removed: 0, notJson: left === null ? "left" : "right" };
  const key = (item: string) => {
    const text = ignoreSpace ? item.trim().replace(/\s+/g, " ") : item;
    return ignoreCase ? text.toLowerCase() : text;
  };
  const [a, b] = [splitLines(left), splitLines(right)];
  const rows: Row[] = [];
  let [x, y] = [0, 0];
  let [added, removed] = [0, 0];
  const block: { left: number[]; right: number[] } = { left: [], right: [] };
  /** Removed and added lines that stand together are shown next to each other. */
  const flush = () => {
    const both = Math.min(block.left.length, block.right.length);
    for (let i = 0; i < both; i++) {
      const [parts, others] = markWords(a[block.left[i]], b[block.right[i]], key);
      rows.push({ kind: "changed", left: block.left[i] + 1, right: block.right[i] + 1, before: parts, after: others });
    }
    for (const i of block.left.slice(both)) rows.push({ kind: "removed", left: i + 1, right: 0, before: [[a[i], true]], after: [] });
    for (const i of block.right.slice(both)) rows.push({ kind: "added", left: 0, right: i + 1, before: [], after: [[b[i], true]] });
    removed += block.left.length;
    added += block.right.length;
    block.left = [];
    block.right = [];
  };
  for (const edit of diff(a, b, key)) {
    if (edit === "removed") block.left.push(x++);
    else if (edit === "added") block.right.push(y++);
    else {
      flush();
      rows.push({ kind: "same", left: x + 1, right: y + 1, before: [[a[x++], false]], after: [[b[y++], false]] });
    }
  }
  flush();
  return { rows, added, removed };
}

export type Shown = Row | { kind: "gap"; count: number };

/** Long stretches without a change become one row that says how many lines it hides. */
export function fold(rows: readonly Row[], around = 3): Shown[] {
  const near = new Uint8Array(rows.length);
  rows.forEach(({ kind }, i) => {
    if (kind !== "same") near.fill(1, Math.max(0, i - around), i + around + 1);
  });
  const shown: Shown[] = [];
  for (let i = 0; i < rows.length; ) {
    let end = i;
    while (end < rows.length && !near[end]) end++;
    if (end - i > 1) shown.push({ kind: "gap", count: end - i });
    else if (end > i) shown.push(rows[i]);
    if (end < rows.length) shown.push(rows[end]);
    i = end + 1;
  }
  return shown;
}

const whole = (parts: readonly Part[]) => parts.map(([text]) => text).join("");

/** The same as a patch file that git and other programs can apply. */
export function writePatch(rows: readonly Row[], name = "text.txt", around = 3): string {
  const lines: string[] = [];
  const near = fold(rows, around);
  let hunk: Row[] = [];
  const flush = () => {
    if (!hunk.length) return;
    const [left, right] = [hunk.filter((row) => row.left), hunk.filter((row) => row.right)];
    lines.push(`@@ -${left[0]?.left ?? 0},${left.length} +${right[0]?.right ?? 0},${right.length} @@`);
    for (let i = 0; i < hunk.length; ) {
      let end = i;
      while (end < hunk.length && hunk[end].kind !== "same") end++;
      for (const row of hunk.slice(i, end)) if (row.left) lines.push(`-${whole(row.before)}`);
      for (const row of hunk.slice(i, end)) if (row.right) lines.push(`+${whole(row.after)}`);
      if (end < hunk.length) lines.push(` ${whole(hunk[end].before)}`);
      i = end + 1;
    }
    hunk = [];
  };
  for (const row of near) {
    if (row.kind === "gap") flush();
    else hunk.push(row);
  }
  flush();
  return lines.length ? `--- a/${name}\n+++ b/${name}\n${lines.join("\n")}\n` : "";
}
