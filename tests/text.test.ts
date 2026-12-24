import { describe, expect, test } from "vitest";
import { diff } from "@/lib/text/diff";
import { compare, fold, writePatch } from "@/lib/tools/compare/logic";
import { explainPattern, troubleOf } from "@/lib/tools/regex/explain";
import { runRegex } from "@/lib/tools/regex/run";

const ask = (before: string, after: string, more = {}) => compare({ before, after, ignoreSpace: false, ignoreCase: false, asJson: false, ...more });
/** Plays the steps of a diff and returns what comes out. */
function replay(a: string[], b: string[]) {
  let [x, y] = [0, 0];
  const out: string[] = [];
  for (const edit of diff(a, b)) {
    if (edit === "removed") x++;
    else if (edit === "added") out.push(b[y++]);
    else {
      expect(a[x]).toBe(b[y]);
      out.push(a[x++]);
      y++;
    }
  }
  expect([x, y]).toEqual([a.length, b.length]);
  return out;
}

describe("compare", () => {
  test("the steps always lead from the old text to the new one", () => {
    const random = (seed: number, length: number) => Array.from({ length }, (_, i) => "abcde"[(seed * (i + 3) * 7919 + i * i) % 5]);
    for (let seed = 1; seed < 60; seed++) {
      const [a, b] = [random(seed, seed % 13), random(seed + 5, (seed * 3) % 17)];
      expect(replay(a, b)).toEqual(b);
    }
    expect(replay([], ["x"])).toEqual(["x"]);
  });
  test("big texts with changes far apart are quick", () => {
    const a = Array.from({ length: 30_000 }, (_, i) => `line ${i}`);
    const b = a.map((line, i) => (i % 900 === 0 ? `${line} new` : line));
    const start = performance.now();
    expect(replay(a, b)).toEqual(b);
    expect(performance.now() - start).toBeLessThan(2500);
  });
  test("marks only the words that changed", () => {
    const { rows, added, removed } = ask("let price = 20;\nsame", "let price = 25;\nsame\nmore");
    expect([added, removed]).toEqual([2, 1]);
    expect(rows[0].after).toEqual([["let price = ", false], ["25", true], [";", false]]);
    expect(rows[2]).toMatchObject({ kind: "added", left: 0, right: 3 });
  });
  test("ignores what it is told to", () => {
    expect(ask("A  b", "a b", { ignoreSpace: true, ignoreCase: true })).toMatchObject({ added: 0, removed: 0 });
    expect(ask('{"a":1,"b":2}', '{"b":2,"a":1}', { asJson: true })).toMatchObject({ added: 0, removed: 0 });
    expect(ask("{", "{}", { asJson: true }).notJson).toBe("left");
  });
  test("folds and writes a patch that git accepts", () => {
    const lines = Array.from({ length: 20 }, (_, i) => String(i));
    const { rows } = ask(lines.join("\n"), lines.map((line) => (line === "10" ? "ten" : line)).join("\n"));
    expect(fold(rows).filter((row) => row.kind === "gap")).toEqual([{ kind: "gap", count: 7 }, { kind: "gap", count: 6 }]);
    expect(writePatch(rows)).toBe("--- a/text.txt\n+++ b/text.txt\n@@ -8,7 +8,7 @@\n 7\n 8\n 9\n-10\n+ten\n 11\n 12\n 13\n");
  });
});

describe("regex", () => {
  const run = (pattern: string, flags: string, text: string, replacement: string | null = null) => runRegex({ pattern, flags, text, replacement });
  test("finds matches with their groups and places", () => {
    const { matches, replaced } = run("(?<y>\\d{4})-(\\d\\d)?", "g", "2026-12 and 2027-", "$<y>");
    expect(matches.map(({ start, end }) => [start, end])).toEqual([[0, 7], [12, 17]]);
    expect(matches[0].groups[0]).toMatchObject({ name: "y", text: "2026", start: 0, end: 4 });
    expect(matches[1].groups[1]).toBeNull();
    expect(replaced).toBe("2026 and 2027");
    expect(run("a", "", "aaa").matches).toHaveLength(1);
    expect(run("", "g", "ab").matches).toHaveLength(3);
  });
  test("explains patterns", () => {
    const words = (pattern: string, flags = "") => explainPattern(pattern, flags).map(({ source, words }) => `${source} ${words}`);
    expect(words("^chai+$")).toEqual(["^ the start of the text", "cha “cha”", "i+ “i” once or more", "$ the end of the text"]);
    expect(words("(?<n>[a-z\\d]{2,})|\\.")).toEqual(["(?<n> keep this as “n”", "[a-z\\d]{2,} one of: a to z, digit, 2 times or more", ") end of the group", "| or", "\\. “.”"]);
    expect(words("(ab)*?")[2]).toBe(")*? end of the group, all of it any number of times, also never, as few as possible");
  });
  test("says what is wrong", () => {
    expect(troubleOf("(a", "")?.message).toMatch(/1 bracket is still open/);
    expect(troubleOf("[a", "")?.message).toMatch(/\[ is still open/);
    expect(troubleOf("*a", "")?.message).toMatch(/nothing in front/);
    expect(troubleOf("[z-a]", "")?.message).toMatch(/backwards/);
    expect(troubleOf("a+", "g")).toBeNull();
  });
});
