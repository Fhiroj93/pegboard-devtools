import { seeded, shuffle } from "@/lib/random";

/** One step of the stack. `value` is the text the step works with, if it needs one. */
export interface Step {
  id: StepId;
  on: boolean;
  value: string;
}

/** Words and numbers in the order people expect: file2 before file10, and é next to e. */
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
/** "\n" and "\t" typed by a visitor become the real signs. */
const unescape = (text: string) => text.replace(/\\([nt\\])/g, (_, sign: string) => (sign === "n" ? "\n" : sign === "t" ? "\t" : "\\"));

/** Text or /pattern/. A broken pattern counts as normal text. */
function finder(value: string): (line: string) => boolean {
  const pattern = /^\/(.+)\/([a-z]*)$/.exec(value);
  if (pattern) {
    try {
      const regex = new RegExp(pattern[1], pattern[2].replace("g", ""));
      return (line) => regex.test(line);
    } catch {
      // Falls through to plain text.
    }
  }
  const words = value.toLowerCase();
  return (line) => line.toLowerCase().includes(words);
}

interface StepInfo {
  name: string;
  /** Label of the value and what stands in it at first. */
  asks?: string;
  start?: string;
  run: (lines: string[], value: string) => string[];
}

export const stepKinds = {
  trim: { name: "Cut spaces at both ends", run: (lines) => lines.map((line) => line.trim()) },
  squeeze: { name: "Many spaces become one", run: (lines) => lines.map((line) => line.replace(/[ \t]+/g, " ")) },
  empty: { name: "Remove empty lines", run: (lines) => lines.filter((line) => line.trim()) },
  unique: { name: "Remove doubles", run: (lines) => [...new Set(lines)] },
  doubles: { name: "Keep only what is there twice", run: (lines) => [...new Set(lines.filter((line, i) => lines.indexOf(line) !== i))] },
  sort: { name: "Sort A to Z", run: (lines) => [...lines].sort(natural.compare) },
  length: { name: "Sort by length", run: (lines) => [...lines].sort((a, b) => a.length - b.length) },
  reverse: { name: "Turn the order round", run: (lines) => [...lines].reverse() },
  shuffle: {
    name: "Shuffle",
    asks: "Seed",
    start: "1",
    run: (lines, value) => shuffle([...lines], seeded(Number(value) || 0)),
  },
  keep: { name: "Keep lines with", asks: "Text or /pattern/", start: "", run: (lines, value) => (value ? lines.filter(finder(value)) : lines) },
  drop: { name: "Remove lines with", asks: "Text or /pattern/", start: "", run: (lines, value) => (value ? lines.filter((line) => !finder(value)(line)) : lines) },
  before: { name: "Put in front", asks: "Text", start: "- ", run: (lines, value) => lines.map((line) => unescape(value) + line) },
  after: { name: "Put behind", asks: "Text", start: ",", run: (lines, value) => lines.map((line) => line + unescape(value)) },
  number: { name: "Number the lines", asks: "Between", start: ". ", run: (lines, value) => lines.map((line, i) => `${i + 1}${unescape(value)}${line}`) },
  split: { name: "Cut into lines at", asks: "At", start: ",", run: (lines, value) => (value ? lines.flatMap((line) => line.split(unescape(value))) : lines) },
  join: { name: "Join into one line", asks: "Between", start: ", ", run: (lines, value) => [lines.join(unescape(value))] },
  first: { name: "Keep the first", asks: "How many", start: "10", run: (lines, value) => lines.slice(0, Math.max(0, Number(value) || 0)) },
} as const satisfies Record<string, StepInfo>;
export type StepId = keyof typeof stepKinds;
export const infoOf = (id: StepId): StepInfo => stepKinds[id];

export interface LinesAnswer {
  output: string;
  /** Number of lines after each step, to show what it did. */
  counts: number[];
}

export function runSteps(text: string, steps: readonly Step[]): LinesAnswer {
  let lines = text ? text.replace(/\r\n?/g, "\n").split("\n") : [];
  const counts: number[] = [];
  for (const { id, on, value } of steps) {
    if (on) lines = infoOf(id).run(lines, value);
    counts.push(lines.length);
  }
  return { output: lines.join("\n"), counts };
}

/** For the worker, which gets one object. */
export const workLines = ({ text, steps }: { text: string; steps: string }) => runSteps(text, readSteps(steps));

/** The stack as text, so that it fits into the bench and into share links. */
export const writeSteps = (steps: readonly Step[]) => JSON.stringify(steps.map(({ id, on, value }) => [id, on ? 1 : 0, value]));
export function readSteps(text: string): Step[] {
  try {
    const list = JSON.parse(text) as [string, number, string][];
    return list.filter(([id]) => Object.hasOwn(stepKinds, id)).map(([id, on, value]) => ({ id: id as StepId, on: on === 1, value: String(value) }));
  } catch {
    return [];
  }
}
