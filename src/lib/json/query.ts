import { bad, good, type Outcome } from "@/lib/outcome";
import { childrenOf, keyOf, readString, rootsOf } from "./print";
import { Kind, type FlatJson } from "./scan";

/**
 * Looks things up in a document with JSONPath (RFC 9535): $.items[0].name, $..price, $.items[*],
 * $.list[-1], $.list[1:3], $['a key'], $.items[?(@.price < 100 && @.stock)].
 */
type Selector =
  | { type: "name"; name: string }
  | { type: "index"; index: number }
  | { type: "slice"; from?: number; to?: number; step: number }
  | { type: "all" }
  | { type: "filter"; test: Test };

interface Step {
  /** Also looks inside everything below, for `..` */
  deep: boolean;
  selectors: Selector[];
}

type Literal = string | number | boolean | null;
type Side = { path: Step[] } | { length: Step[] } | { literal: Literal };
type Test = { op: "and" | "or"; left: Test; right: Test } | { op: "not"; test: Test } | { op: "exists"; path: Step[] } | { op: "compare"; sign: string; left: Side; right: Side };

class PathError extends Error {
  constructor(
    message: string,
    readonly at: number,
  ) {
    super(message);
  }
}

class PathReader {
  private at = 0;
  constructor(private readonly text: string) {}

  read(): Step[] {
    // A leading $ is optional here, because people type `items[0]` too.
    if (!this.take("$") && this.text && !/^[.[]/.test(this.text)) return this.steps([{ deep: false, selectors: [this.dotted()] }]);
    const steps = this.steps();
    if (this.at < this.text.length) this.fail("This part of the path does not make sense");
    return steps;
  }

  private steps(list: Step[] = []): Step[] {
    for (;;) {
      if (this.take("..")) list.push({ deep: true, selectors: this.peek("[") ? this.bracket() : [this.dotted()] });
      else if (this.take(".")) list.push({ deep: false, selectors: [this.dotted()] });
      else if (this.peek("[")) list.push({ deep: false, selectors: this.bracket() });
      else return list;
    }
  }

  private dotted(): Selector {
    if (this.take("*")) return { type: "all" };
    const name = this.match(/[\p{L}\p{N}_$-]+/uy);
    if (!name) this.fail("A name is missing after the point");
    return { type: "name", name: name! };
  }

  private bracket(): Selector[] {
    this.take("[");
    const list: Selector[] = [];
    do {
      this.space();
      list.push(this.selector());
      this.space();
    } while (this.take(","));
    if (!this.take("]")) this.fail("A ] is missing here");
    return list;
  }

  private selector(): Selector {
    if (this.take("*")) return { type: "all" };
    if (this.take("?")) return { type: "filter", test: this.or() };
    if (this.peek("'") || this.peek('"')) return { type: "name", name: this.quoted() };
    const slice = this.match(/(-?\d+)?\s*:\s*(-?\d+)?(?:\s*:\s*(-?\d+)?)?/y);
    if (slice) {
      const [from, to, step] = slice.split(":").map((part) => (part.trim() ? Number(part) : undefined));
      return { type: "slice", from, to, step: step ?? 1 };
    }
    const index = this.match(/-?\d+/y);
    if (index) return { type: "index", index: Number(index) };
    return this.fail("Between [ and ] goes a number, a name in quotes, * or ?(…)");
  }

  private or(): Test {
    let left = this.and();
    while ((this.space(), this.take("||"))) left = { op: "or", left, right: this.and() };
    return left;
  }

  private and(): Test {
    let left = this.single();
    while ((this.space(), this.take("&&"))) left = { op: "and", left, right: this.single() };
    return left;
  }

  private single(): Test {
    this.space();
    if (this.take("!")) return { op: "not", test: this.single() };
    if (this.take("(")) {
      const inner = this.or();
      this.space();
      if (!this.take(")")) this.fail("A ) is missing here");
      return inner;
    }
    const left = this.side();
    this.space();
    const sign = this.match(/==|!=|<=|>=|<|>/y);
    if (!sign) return "path" in left ? { op: "exists", path: left.path } : this.fail("A comparison such as == or < is missing here");
    this.space();
    return { op: "compare", sign, left, right: this.side() };
  }

  private side(): Side {
    if (this.take("length(")) {
      this.space();
      if (!this.take("@")) this.fail("length() needs a path that starts with @");
      const path = this.steps();
      this.space();
      if (!this.take(")")) this.fail("A ) is missing here");
      return { length: path };
    }
    if (this.take("@")) return { path: this.steps() };
    if (this.peek("'") || this.peek('"')) return { literal: this.quoted() };
    const number = this.match(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y);
    if (number) return { literal: Number(number) };
    const word = this.match(/true|false|null/y);
    if (word) return { literal: word === "null" ? null : word === "true" };
    return this.fail("Compare with @.name, a number, or text in quotes");
  }

  private quoted(): string {
    const raw = this.match(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/y);
    if (!raw) this.fail("This text is never closed");
    return raw!.slice(1, -1).replace(/\\(.)/g, "$1");
  }

  private space = () => void this.match(/\s+/y);
  private peek = (text: string) => this.text.startsWith(text, this.at);
  private take(text: string) {
    if (!this.peek(text)) return false;
    this.at += text.length;
    return true;
  }
  private match(pattern: RegExp): string | undefined {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text)?.[0];
    if (found) this.at += found.length;
    return found;
  }
  private fail(message: string): never {
    throw new PathError(message, this.at);
  }
}

function literalOf(doc: FlatJson, node: number): Literal | undefined {
  switch (doc.kind[node]) {
    case Kind.String:
      return readString(doc, doc.start[node], doc.end[node]);
    case Kind.Number:
      return Number(doc.text.slice(doc.start[node], doc.end[node]));
    case Kind.True:
      return true;
    case Kind.False:
      return false;
    case Kind.Null:
      return null;
  }
}

function sideValue(doc: FlatJson, node: number, side: Side): Literal | undefined {
  if ("literal" in side) return side.literal;
  const [found] = walk(doc, [node], "path" in side ? side.path : side.length);
  if (found === undefined) return undefined;
  if ("path" in side) return literalOf(doc, found);
  return doc.kind[found] === Kind.String ? [...String(literalOf(doc, found))].length : doc.kind[found] <= Kind.Array ? doc.size[found] : undefined;
}

function passes(doc: FlatJson, node: number, test: Test): boolean {
  switch (test.op) {
    case "and":
      return passes(doc, node, test.left) && passes(doc, node, test.right);
    case "or":
      return passes(doc, node, test.left) || passes(doc, node, test.right);
    case "not":
      return !passes(doc, node, test.test);
    case "exists":
      return walk(doc, [node], test.path).length > 0;
    case "compare": {
      const left = sideValue(doc, node, test.left);
      const right = sideValue(doc, node, test.right);
      if (test.sign === "==") return left === right;
      if (test.sign === "!=") return left !== right;
      if (left == null || right == null || typeof left !== typeof right || typeof left === "boolean") return false;
      return test.sign === "<" ? left < right : test.sign === ">" ? left > right : test.sign === "<=" ? left <= right : left >= right;
    }
  }
}

function pickFrom(doc: FlatJson, node: number, selector: Selector, found: number[]) {
  const isArray = doc.kind[node] === Kind.Array;
  if (doc.kind[node] > Kind.Array) return;
  if (selector.type === "name") {
    if (isArray) return;
    // The last one wins when a key is there twice, as in every JSON parser.
    const match = childrenOf(doc, node).findLast((child) => keyOf(doc, child) === selector.name);
    if (match !== undefined) found.push(match);
    return;
  }
  const children = childrenOf(doc, node);
  if (selector.type === "all") found.push(...children);
  else if (selector.type === "filter") found.push(...children.filter((child) => passes(doc, child, selector.test)));
  else if (!isArray) return;
  else if (selector.type === "index") {
    const child = children.at(selector.index);
    if (child !== undefined) found.push(child);
  } else {
    const { step } = selector;
    const count = children.length;
    const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value < 0 ? value + count : value));
    if (step > 0) for (let i = clamp(selector.from ?? 0, 0, count); i < clamp(selector.to ?? count, 0, count); i += step) found.push(children[i]);
    if (step < 0) for (let i = clamp(selector.from ?? count - 1, -1, count - 1); i > (selector.to === undefined ? -1 : clamp(selector.to, -1, count - 1)); i += step) found.push(children[i]);
  }
}

function walk(doc: FlatJson, from: readonly number[], steps: readonly Step[]): number[] {
  let nodes = [...from];
  for (const { deep, selectors } of steps) {
    const found: number[] = [];
    for (const node of nodes) {
      const last = deep ? doc.next[node] : node + 1;
      for (let at = node; at < last; at++) for (const selector of selectors) pickFrom(doc, at, selector, found);
    }
    nodes = deep ? [...new Set(found)] : found;
  }
  return nodes;
}

/** Finds the nodes a path points at. */
export function query(doc: FlatJson, path: string): Outcome<number[]> {
  try {
    return good(walk(doc, rootsOf(doc), new PathReader(path.trim()).read()));
  } catch (error) {
    if (!(error instanceof PathError)) throw error;
    return bad(`${error.message}.`, { line: 1, column: error.at + 1 });
  }
}

/** The address of a node, such as $.items[0].title */
export function pathTo(doc: FlatJson, node: number): string {
  const parts: string[] = [];
  for (let at = node; doc.parent[at] >= 0; at = doc.parent[at]) {
    if (doc.keyStart[at] < 0) {
      let index = 0;
      for (let before = doc.parent[at] + 1; before < at; before = doc.next[before]) index++;
      parts.push(`[${index}]`);
      continue;
    }
    const key = keyOf(doc, at);
    parts.push(/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? `.${key}` : `['${key.replace(/['\\]/g, "\\$&")}']`);
  }
  return `$${parts.reverse().join("")}`;
}
