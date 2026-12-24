"use client";

import type { Remark } from "@/lib/remark";
import { useMainField } from "./tool-context";
import { selectAt } from "./trouble-box";
import "./panes.css";

/** More than this is not read by anyone. The rest is counted. */
const MOST = 8;

/** Things that work but deserve a second look, each with a way to its line. */
export function Remarks({ items, title = "Look twice" }: { items: readonly Remark[]; title?: string }) {
  const field = useMainField();
  if (!items.length) return null;
  return (
    <section className="remarks" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {items.slice(0, MOST).map(({ text, line }, i) => (
          <li key={i}>
            {text}{" "}
            {line && (
              <button type="button" className="word" onClick={() => field.current && selectAt(field.current, line, 1)}>
                Line {line}
              </button>
            )}
          </li>
        ))}
        {items.length > MOST && <li>And {items.length - MOST} more like these.</li>}
      </ul>
    </section>
  );
}
