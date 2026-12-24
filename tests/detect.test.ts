import { describe, expect, test } from "vitest";
import { detect } from "@/lib/detect";
import type { BuiltId } from "@/lib/tools/registry";
import { samples } from "@/lib/samples";

const now = new Date("2026-12-24T12:00:00Z");
const base64 = (text: string) => btoa(text).replaceAll("=", "");
const token = (claims: object) => `${base64('{"alg":"HS256"}')}.${base64(JSON.stringify(claims))}.c2ln`;
const seconds = (days: number) => Math.floor(now.getTime() / 1000) + days * 86_400;

/** Content, the tool that has to come first, and a part of the reason on its tag. */
const cases: [string, BuiltId, RegExp?][] = [
  [token({ exp: seconds(3) + 60 }), "jwt", /expires in 3 days/],
  [`Bearer ${token({ exp: seconds(-2) - 60 })}`, "jwt", /ran out 2 days ago/],
  [token({ sub: "1" }), "jwt", /never expires/],
  ['{"a":1,"b":[1,2]}', "json", /object with 2 keys/],
  ['[{"a":1},{"a":2}]', "json", /list of 2 things/],
  ['{\n  "a": 1,\n  "b": 2,\n}', "json", /breaks in line/],
  ['{"a":1}\n{"a":2}', "json", /2 JSON documents/],
  ["curl -X POST https://api.example.com/v1 -d 'a=1'", "curl", /api\.example\.com/],
  ["https://shop.example/tea?size=2&utm_source=mail", "url", /2 parameters, 1 of them/],
  ["example.com/path", "url"],
  ["q=chai&page=2", "url", /2 parameters/],
  ["Hello%20World%2C%20how", "url", /Percent/],
  ["data:image/png;base64,iVBORw0KGgo=", "image-data-uri", /picture/],
  ['<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>', "svg-jsx"],
  ["<!doctype html><html><body><p>Hi</p></body></html>", "html-css", /HTML/],
  ["<div class='a'><p>Hi</p></div>", "html-css", /HTML/],
  ['<?xml version="1.0"?><note><to>Asha</to></note>', "xml"],
  ["<note><to>Asha</to></note>", "xml"],
  ["*/15 9-17 * * 1-5", "cron", /Every 15 minutes/],
  ["@daily", "cron"],
  ["0 9 * * MON", "cron", /Monday/],
  ["1798099200", "timestamp", /December 2026/],
  ["1798099200123", "timestamp"],
  ["2026-12-27", "timestamp", /in 2 days/],
  ["24 Dec 2026, 6:30 pm", "timestamp"],
  ["2026-12-24T14:05:09Z", "timestamp"],
  ["#ff5a1f", "colour", /close to/],
  ["rgb(255, 99, 71)", "colour", /tomato/],
  ["oklch(62% 0.17 250)", "colour"],
  ["c232ab00-9414-41ec-b3c8-9f6bdeced846", "ids", /version 4/],
  ["01ARZ3NDEKTSV4RRFFQ69G5FAV", "ids", /ULID/],
  ["507f1f77bcf86cd799439011", "ids", /ObjectId/],
  ["d41d8cd98f00b204e9800998ecf8427e", "hash", /MD5/],
  ["2aae6c35c94fcfb415dbe95f408b9ce91ee846ed", "hash", /Git/],
  ["e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", "hash", /SHA-256/],
  ["0xff5a1f", "number-bases", /hex/],
  ["0b101101", "number-bases", /binary/],
  ["01001000 01101001", "number-bases", /Bits/],
  ["42", "number-bases"],
  ["SGVsbG8sIFdvcmxkIQ==", "base64", /Hello, World!/],
  ["eyJuYW1lIjoiQXNoYSJ9", "base64", /JSON/],
  ["iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB", "base64", /PNG/],
  ["Caf&eacute; &amp; bar", "html-entities", /2 HTML entities/],
  ["select id, name from users where id = 1", "sql", /users/],
  ["WITH t AS (SELECT 1) SELECT * FROM t", "sql"],
  [".card { color: red; padding: 4px }", "html-css", /CSS/],
  ["@media (min-width: 600px) { a { color: red; } }", "html-css", /CSS/],
  ["name: pegboard\nversion: 1\njobs:\n  - build\n  - test", "json-yaml"],
  ['[package]\nname = "pegboard"\nversion = "1.0"', "json-toml"],
  ["PORT=3000\nAPI_URL=https://a.example\nDEBUG=", "compare", /\.env/],
  ["id,name,city\n1,Asha,Pune\n2,Ravi,Kochi", "json-csv", /3 columns/],
  ["a\tb\n1\t2\n3\t4", "json-csv", /2 columns/],
  ["# Pegboard\n\nA **toolbox** for [everyone](https://a.example).", "markdown"],
  ["/^[\\w.]+@\\w+$/i", "regex"],
  ["(?<year>\\d{4})-\\d{2}", "regex"],
  ["-rw-r--r--  1 asha staff 4096 notes.txt", "chmod", /644/],
  ["chmod 755 script.sh", "chmod", /755/],
  ["getUserById", "case", /4 words/],
  ["Hello there, how are you?", "case", /5 words/],
  ["Dear Asha,\nthe tea is ready, come soon.\nRavi", "lines", /3 lines/],
];

describe("detection", () => {
  test.each(cases)("%s", (content, tool, reason = /./) => {
    const [best] = detect(content, now);
    expect(best.tool).toBe(tool);
    expect(best.reason).toMatch(reason);
  });
  test("ranks at most four, each tool once, with a full sentence", () => {
    for (const [content] of cases) {
      const guesses = detect(content, now);
      expect(guesses.length).toBeLessThanOrEqual(4);
      expect(new Set(guesses.map(({ tool }) => tool)).size).toBe(guesses.length);
      for (const { reason } of guesses) expect(reason).toMatch(/^\S.*[.?!”]$/s);
    }
    expect(detect("  \n ", now)).toEqual([]);
  });
  test("the samples on the rail find their tools", () => {
    expect(samples.map(({ make }) => detect(make(), new Date())[0].tool)).toEqual(["jwt", "json", "cron", "timestamp", "colour", "json-csv"]);
  });
  test("big content is quick", () => {
    const big = `[${Array.from({ length: 90_000 }, (_, i) => `{"id":${i},"name":"Asha"}`).join(",")}]`;
    const start = performance.now();
    expect(detect(big, now)[0].tool).toBe("json");
    expect(performance.now() - start).toBeLessThan(400);
  });
});
