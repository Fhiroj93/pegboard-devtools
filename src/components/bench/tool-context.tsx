"use client";

import { createContext, useContext, useRef, type ReactNode, type RefObject } from "react";
import { benchOf, fileOf } from "@/lib/store/bench";
import { useStore } from "@/lib/store/store";
import type { ToolId } from "@/lib/tools/registry";

interface ToolPage {
  id: ToolId;
  /** The main editor of the page, so that an error message can put the cursor in the right place. */
  mainField: RefObject<HTMLTextAreaElement | null>;
}

const ToolContext = createContext<ToolPage | null>(null);

export function ToolProvider({ id, children }: { id: ToolId; children: ReactNode }) {
  const mainField = useRef<HTMLTextAreaElement>(null);
  return <ToolContext value={{ id, mainField }}>{children}</ToolContext>;
}

function useToolPage(): ToolPage {
  const page = useContext(ToolContext);
  if (!page) throw new Error("This component has to be inside a tool page.");
  return page;
}

export const useToolId = () => useToolPage().id;
export const useMainField = () => useToolPage().mainField;

/**
 * One named field of the tool, like useState. The difference: the value stays when you visit another tool
 * and come back, "Pass the result to" can fill it, and share links include it.
 */
export function useField(name: string, initial = ""): [string, (next: string) => void] {
  const bench = benchOf(useToolId());
  const value = useStore(bench)[name] ?? initial;
  return [value, (next) => bench.write({ ...bench.read(), [name]: next })];
}

/** Like useField for a fixed set of values. Anything else, for example from an old share link, becomes the first one. */
export function useChoice<T extends string>(name: string, options: readonly T[], initial: T = options[0]): [T, (next: T) => void] {
  const [value, write] = useField(name, initial);
  return [options.includes(value as T) ? (value as T) : initial, write];
}

export function useFlag(name: string, initial = false): [boolean, (next: boolean) => void] {
  const [value, write] = useField(name, initial ? "yes" : "no");
  return [value === "yes", (next) => write(next ? "yes" : "no")];
}

/** The file that was dropped on the tool, if any. */
export function useToolFile(): [File | null, (next: File | null) => void] {
  const store = fileOf(useToolId());
  return [useStore(store), store.write];
}
