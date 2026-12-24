import type { ToolId } from "@/lib/tools/registry";
import { Store } from "./store";

/** The fields of one tool, by name. The main one is always called `input`. */
export type Fields = Readonly<Record<string, string>>;

const EMPTY: Fields = {};

/**
 * What lies on each tool's bench. It is kept in memory only: it survives a visit to another tool, it is
 * gone when the tab closes, and it is never sent or saved anywhere.
 */
const benches = new Map<ToolId, Store<Fields>>();
const files = new Map<ToolId, Store<File | null>>();

export function benchOf(id: ToolId): Store<Fields> {
  const known = benches.get(id);
  if (known) return known;
  const bench = new Store<Fields>(EMPTY);
  benches.set(id, bench);
  return bench;
}

export function fileOf(id: ToolId): Store<File | null> {
  const known = files.get(id);
  if (known) return known;
  const file = new Store<File | null>(null);
  files.set(id, file);
  return file;
}

export interface Content {
  text: string;
  file: File | null;
}

/** Puts content on another tool's bench, so it is there when that page opens. */
export function handOver(id: ToolId, { text, file }: Content) {
  const bench = benchOf(id);
  // New content decides its own direction again.
  bench.write({ ...bench.read(), input: text, from: "", mode: "" });
  fileOf(id).write(file);
}
