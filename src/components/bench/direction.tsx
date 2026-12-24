"use client";

import { benchOf } from "@/lib/store/bench";
import { Choice } from "./controls";
import { useField, useToolId } from "./tool-context";

/**
 * For tools that work both ways. The content decides the direction when it is clear what it is. When it is
 * not, or while the field is empty, the visitor's choice counts.
 */
export function useDirection<Side extends string>(sides: readonly [Side, Side], guess: (text: string) => Side | null) {
  const [text] = useField("input");
  const [asked] = useField("from");
  const from = (text.trim() ? guess(text) : null) ?? (sides.includes(asked as Side) ? (asked as Side) : sides[0]);
  return { from, to: sides[from === sides[0] ? 1 : 0] };
}

interface DirectionChoiceProps<Side extends string> {
  names: Readonly<Record<Side, string>>;
  from: Side;
  /** The result as text. Changing the direction moves it to the left, so the work continues from there. */
  result: string;
}

export function DirectionChoice<Side extends string>({ names, from, result }: DirectionChoiceProps<Side>) {
  const bench = benchOf(useToolId());
  const [first, second] = Object.keys(names) as [Side, Side];
  return (
    <Choice
      label="Direction"
      value={from}
      onChange={(next) => bench.write({ ...bench.read(), from: next, ...(result ? { input: result } : {}) })}
      options={[
        { value: first, label: `${names[first]} to ${names[second]}` },
        { value: second, label: `${names[second]} to ${names[first]}` },
      ]}
    />
  );
}
