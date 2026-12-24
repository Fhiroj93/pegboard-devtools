import { expect, test } from "vitest";
import { findTools } from "@/lib/search";
import { builtIds } from "@/lib/tools/registry";

test.each([
  ["json", "json"],
  ["yaml to json", "json-yaml"],
  ["json csv", "json-csv"],
  ["xml json", "json-xml"],
  ["epoch", "timestamp"],
  ["unix time", "timestamp"],
  ["guid", "ids"],
  ["sha256", "hash"],
  ["diff", "compare"],
  ["b64", "base64"],
  ["slug", "case"],
  ["permissions", "chmod"],
  ["contrast", "colour"],
  ["color", "colour"],
  ["the qr code", "qr"],
])("%s finds %s", (query, id) => expect(findTools(query)[0]).toBe(id));

test("no query lists every tool, nonsense finds nothing", () => {
  expect(findTools("")).toEqual(builtIds);
  expect(findTools("zzzqx")).toEqual([]);
});
