import { describe, expect, test } from "vitest";
import { writeTypes, type TypesQuestion } from "@/lib/tools/json-to-types/logic";

const make = (text: string, more: Partial<TypesQuestion> = {}) => writeTypes({ text, target: "typescript", python: "pydantic", root: "Order", formats: true, choices: true, ...more }).output;

const order = '{"id":1,"placed":"2026-03-14T09:30:00+05:30","customer":{"name":"Asha","city":"Pune"},"items":[{"sku":"A","price":20},{"sku":"B","price":4.5,"note":null},{"sku":"C","price":1,"note":"x"}],"home-page":"https://a.b","empty":[]}';

describe("JSON to types", () => {
  test("TypeScript: parts of a list are compared with each other", () => {
    expect(make(order)).toBe(`export interface Order {
  id: number;
  placed: string; // date and time
  customer: Customer;
  items: Item[];
  "home-page": string; // address
  empty: unknown[];
}

export interface Item {
  sku: string;
  price: number;
  note?: string | null;
}

export interface Customer {
  name: string;
  city: string;
}`);
  });

  test("Zod puts parts first and knows formats", () => {
    const zod = make(order, { target: "zod" });
    expect(zod.indexOf("const Item")).toBeLessThan(zod.indexOf("const Order"));
    expect(zod).toContain("  note: z.string().nullable().optional(),");
    expect(zod).toContain("  placed: z.iso.datetime({ offset: true }),");
    expect(zod).toContain("export type Order = z.infer<typeof Order>;");
  });

  test("Python in three styles", () => {
    expect(make(order, { target: "python" })).toContain('    home_page: str = Field(alias="home-page")');
    const plain = make('{"a":[{"x":1,"class":2},{"class":3}]}', { target: "python", python: "dataclass" });
    expect(plain).toBe('from dataclasses import dataclass\n\n\n@dataclass\nclass AItem:\n    class_: int  # "class" in the JSON\n    x: int | None = None\n\n\n@dataclass\nclass Order:\n    a: list[AItem]');
    expect(make('{"a b":1}', { target: "python", python: "typeddict" })).toContain('Order = TypedDict(\n    "Order",\n    {\n        "a b": int,\n    },\n)');
    expect(make(order, { target: "python", python: "typeddict" })).toContain('        "placed": str,\n');
  });

  test("Go is lined up like gofmt does it", () => {
    expect(make('{"id":1,"home_url":"x","at":"2026-03-14T09:30:00Z","to":{"zip":null}}', { target: "go" })).toBe(`package main

import "time"

type Order struct {
	ID      int64     \`json:"id"\`
	HomeURL string    \`json:"home_url"\`
	At      time.Time \`json:"at"\`
	To      To        \`json:"to"\`
}

type To struct {
	Zip any \`json:"zip"\`
}`);
  });

  test("JSON Schema", () => {
    const schema = JSON.parse(make(order, { target: "schema" }));
    expect(schema.$defs.Item.required).toEqual(["sku", "price"]);
    expect(schema.$defs.Item.properties.note).toEqual({ type: ["string", "null"] });
    expect(schema.$ref).toBe("#/$defs/Order");
  });

  test("the same shape gets one name, different ones with the same key get two", () => {
    expect(make('{"bill":{"city":"a"},"ship":{"city":"b"}}')).toContain("  bill: Bill;\n  ship: Bill;");
    const two = make('{"a":{"to":{"x":1}},"b":{"to":{"y":1}}}');
    expect(two).toContain("to: To;");
    expect(two).toContain("to: BTo;");
  });

  test("lists at the top, single values, mixed lists, JSON Lines", () => {
    expect(make('[{"a":1},{"a":"x"}]', { root: "Orders" })).toBe("export type Orders = Order[];\n\nexport interface Order {\n  a: string | number;\n}");
    expect(make("5")).toBe("export type Order = number;");
    expect(make('[1,"a",null]')).toBe("export type Order = (string | number | null)[];");
    expect(make('{"a":1}\n{"b":2}')).toBe("export interface Order {\n  a?: number;\n  b?: number;\n}");
  });

  test("keys that are data make a record, repeated words make a choice", () => {
    expect(make('{"stock":{"1042":5,"1043":0}}')).toContain("stock: Record<string, number>;");
    const rows = `[${["open", "done", "open", "open", "done"].map((state) => `{"state":"${state}"}`).join(",")}]`;
    expect(make(rows)).toContain('state: "done" | "open";');
    expect(make(rows, { choices: false })).toContain("state: string;");
  });
});
