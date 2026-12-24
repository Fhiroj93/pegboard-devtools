import { describe, expect, test } from "vitest";
import { printAll, valueOf } from "@/lib/json/print";
import { pathTo, query } from "@/lib/json/query";
import { repair } from "@/lib/json/repair";
import { scan, type FlatJson } from "@/lib/json/scan";

const read = (text: string): FlatJson => {
  const { value, trouble } = scan(text);
  if (!value) throw new Error(trouble.message);
  return value;
};
const wrong = (text: string) => {
  const { trouble } = scan(text);
  if (!trouble) throw new Error("This should not be accepted");
  return trouble;
};

describe("reading", () => {
  test("agrees with JSON.parse on valid documents", () => {
    for (const text of ['{"a":[1,2,{"b":null}],"c":"d\\u00e9\\n"}', "[]", "{}", ' "x" ', "-0.5e+10", "true", "[[[]]]", '{"":{"":""}}', '\ufeff{"a":1}']) {
      expect(valueOf(read(text))).toEqual(JSON.parse(text.replace("\ufeff", "")));
    }
  });
  test("rejects what JSON.parse rejects", () => {
    for (const text of ["", "{", "[1,]", '{"a":1,}', "{a:1}", "{'a':1}", "[01]", "[1.]", "[.5]", "[+1]", "nul", "[1 2]", '["a\nb"]', '["\\x"]', '["\\u12g4"]', "[1]]", '{"a" 1}', "[NaN]", "tru", "[1,,2]", '"abc']) {
      expect(() => JSON.parse(text), text).toThrow();
      expect(scan(text).trouble, text).toBeDefined();
    }
  });
  test("keeps numbers exactly as they were written", () => {
    expect(printAll(read('{"id":12345678901234567890,"price":1.10,"big":1E400}'), { indent: null })).toBe('{"id":12345678901234567890,"price":1.10,"big":1E400}');
  });
  test("does not fall over when a document is nested a hundred thousand levels deep", () => {
    const deep = "[".repeat(100_000) + "]".repeat(100_000);
    expect(printAll(read(deep), { indent: null })).toBe(deep);
  });
  test("reads JSON Lines", () => {
    const doc = read('{"a":1}\n{"a":2}\r\n\n[3]\n');
    expect(doc.roots).toBe(3);
    expect(printAll(doc, { indent: null })).toBe('{"a":1}\n{"a":2}\n[3]');
  });
});

describe("exact places and plain reasons", () => {
  const cases: [string, number, number, RegExp][] = [
    ['{\n  "a": 1,\n}', 2, 9, /comma after the last/],
    ["{\n  name: 1\n}", 2, 3, /key name needs double quotes/],
    ["{'a': 1}", 1, 2, /double quotes/],
    ['{"a": 1\n "b": 2}', 2, 2, /comma is missing/],
    ['{"a": [1, 2}', 1, 12, /closed with a }/],
    ['{"a": [1, 2', 1, 12, /2 brackets are still open/],
    ['["abc', 1, 2, /never closed/],
    ['["abc\n"]', 1, 6, /does not end on this line/],
    ['{"a": None}', 1, 7, /None is not JSON/],
    ["[1, 007]", 1, 5, /cannot start with a zero/],
    ['{"path": "C:\\dir"}', 1, 13, /does not know \\d/],
    ["// hi\n{}", 1, 1, /no comments/],
    ["<!doctype html>", 1, 1, /HTML/],
    ['{"a": 1} {"b": 2}', 1, 10, /after the end/],
    ['{"a"= 1}', 1, 5, /colon/],
    ["{\u00a0}", 1, 2, /invisible character/],
    ["[“a”]", 1, 2, /curved quotes/],
  ];
  test.each(cases)("%j", (text, line, column, message) => {
    const trouble = wrong(text);
    expect(trouble.message).toMatch(message);
    expect([trouble.line, trouble.column]).toEqual([line, column]);
  });
});

describe("writing", () => {
  const doc = read('{"b":[1,{"z":1,"a":[]}],"a10":1,"a2":{}}');
  test("indents", () => expect(printAll(doc, { indent: "  " })).toBe(JSON.stringify(JSON.parse(doc.text), null, 2)));
  test("minifies", () => expect(printAll(doc, { indent: null })).toBe(doc.text));
  test("sorts keys at every level, numbers in them by size", () => {
    expect(printAll(doc, { indent: null, sort: true })).toBe('{"a2":{},"a10":1,"b":[1,{"a":[],"z":1}]}');
  });
});

describe("looking things up", () => {
  const doc = read('{"items":[{"name":"pen","price":20,"tags":["a"]},{"name":"bag","price":450},{"name":"cup"}],"a key":{"price":1}}');
  const find = (path: string) => query(doc, path).value?.map((node) => valueOf(doc, node));
  test.each<[string, unknown[]]>([
    ["$.items[0].name", ["pen"]],
    ["items[0].name", ["pen"]],
    ["$.items[*].name", ["pen", "bag", "cup"]],
    ["$.items[-1].name", ["cup"]],
    ["$.items[0:2].name", ["pen", "bag"]],
    ["$.items[::-1].name", ["cup", "bag", "pen"]],
    ["$..price", [20, 450, 1]],
    ["$['a key'].price", [1]],
    ["$.items[?(@.price > 100)].name", ["bag"]],
    ["$.items[?@.price && @.name != 'pen'].name", ["bag"]],
    ["$.items[?!@.price].name", ["cup"]],
    ["$.items[?length(@.tags) == 1].name", ["pen"]],
    ["$.items[0,2].name", ["pen", "cup"]],
    ["$.nothing", []],
  ])("%s", (path, expected) => expect(find(path)).toEqual(expected));
  test("says what is wrong with a path", () => {
    expect(query(doc, "$.items[").trouble?.message).toMatch(/Between/);
    expect(query(doc, "$.items[0").trouble?.message).toMatch(/] is missing/);
  });
  test("gives every node an address that finds it again", () => {
    for (let node = 0; node < doc.count; node++) expect(query(doc, pathTo(doc, node)).value).toEqual([node]);
  });
});

describe("mending", () => {
  test.each<[string, unknown]>([
    ["{a: 1, 'b': 'it\\'s', c: [1, 2,],}", { a: 1, b: "it's", c: [1, 2] }],
    ['{"a": 1 "b": 2}', { a: 1, b: 2 }],
    ['{"a": [1, 2', { a: [1, 2] }],
    ["{'ok': True, 'none': None}", { ok: true, none: null }],
    ['// note\n{"a": 1 /* one */}', { a: 1 }],
    ["const data = {a: 1};", { a: 1 }],
    ['callback({"a": 1});', { a: 1 }],
    ['{\\"a\\": 1}', { a: 1 }],
    ["{“a”: “b”}", { a: "b" }],
    ['{"a": 0x1F, "b": .5, "c": +3, "d": 1_000}', { a: 31, b: 0.5, c: 3, d: 1000 }],
    ['{"path": "C:\\dir"}', { path: "C:\\dir" }],
    ['{"a": hello world, "b": 2}', { a: "hello world", b: 2 }],
    ["[1, 2, ...]", [1, 2]],
  ])("%j", (text, expected) => expect(JSON.parse(repair(text)!.text)).toEqual(expected));
  test("lists what it did", () => expect(repair("{a: 1,}")!.changes).toEqual(["put keys in double quotes", "removed commas that were too many"]));
  test("gives up instead of inventing", () => expect(repair("{:::")).toBeNull());
});

test("5 MB are read and written in well under two seconds", () => {
  const row = '{"id":1234,"name":"Asha Verma","tags":["one","two"],"active":true,"score":12.5}';
  const text = `[${Array.from({ length: 63_000 }, () => row).join(",")}]`;
  expect(text.length).toBeGreaterThan(5_000_000);
  const began = performance.now();
  const doc = read(text);
  printAll(doc, { indent: "  " });
  expect(performance.now() - began).toBeLessThan(2000);
});
