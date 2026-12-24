"use client";

import { useState } from "react";
import { plural } from "@/lib/words";
import type { Part, Shown } from "./logic";

/** Drawing more rows than this at once makes the page slow, and nobody reads so many. */
const STEP = 1500;

const Line = ({ parts }: { parts: readonly Part[] }) => parts.map(([text, marked], i) => (marked ? <mark key={i}>{text}</mark> : text));

/** The changes side by side, or one below the other. */
export function Changes({ rows, split }: { rows: readonly Shown[]; split: boolean }) {
  const [most, setMost] = useState(STEP);
  return (
    <div className="changes tray-deep" data-split={split || undefined} role="region" aria-label="Changes" tabIndex={0}>
      {rows.slice(0, most).map((row, i) => {
        if (row.kind === "gap") return <p key={i} className="change-gap">{plural(row.count, "line")} without a change</p>;
        const { kind, left, right, before, after } = row;
        const old = (
          <div className="change-side" data-kind={left ? (kind === "same" ? "same" : "removed") : "none"}>
            <span>{left || ""}</span>
            <code>{left > 0 && kind !== "same" && <span className="sr-only">Removed: </span>}<Line parts={before} /></code>
          </div>
        );
        const fresh = (
          <div className="change-side" data-kind={right ? (kind === "same" ? "same" : "added") : "none"}>
            <span>{right || ""}</span>
            <code>{right > 0 && kind !== "same" && <span className="sr-only">Added: </span>}<Line parts={after} /></code>
          </div>
        );
        return (
          <div key={i} className="change">
            {(split || left > 0) && old}
            {(split || (right > 0 && kind !== "same")) && fresh}
          </div>
        );
      })}
      {rows.length > most && (
        <button type="button" className="word m-3" onClick={() => setMost(most + STEP)}>
          Show more. {plural(rows.length - most, "row")} left.
        </button>
      )}
    </div>
  );
}
