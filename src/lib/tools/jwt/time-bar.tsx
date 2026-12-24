"use client";

import { fromNow, utcWords } from "@/lib/time/words";
import type { Span } from "./logic";

const words = { open: "Valid", early: "Not valid yet", over: "Expired", endless: "Never expires" } as const;

/** From the moment the token was made to the moment it runs out, with a peg where we are now. */
export function TimeBar({ span: { phase, start, end }, now }: { span: Span; now: number }) {
  const from = start ?? (end === null ? now : Math.min(now, end) - 3_600_000);
  const to = end ?? Math.max(now, from) + 3_600_000;
  // A tenth of the bar is kept on both sides for "before" and "after".
  const at = Math.max(0.02, Math.min(0.98, 0.1 + ((now - from) / Math.max(1, to - from)) * 0.8));
  return (
    <section className="time-bar" data-phase={phase} aria-label="How long the token is valid">
      <p className="time-word" role="status">
        {words[phase]}
        {end !== null && <span> {phase === "over" ? `ran out ${fromNow(end, now, 2)}` : `runs out ${fromNow(end, now, 2)}`}</span>}
      </p>
      <div className="time-track" aria-hidden>
        <i style={{ left: `${at * 100}%` }} />
      </div>
      <dl>
        <div>
          <dt>{start === null ? "Start is not in the token" : "Made"}</dt>
          <dd>{start !== null && utcWords(start)}</dd>
        </div>
        <div>
          <dt>{end === null ? "No end" : "Runs out"}</dt>
          <dd>{end !== null && utcWords(end)}</dd>
        </div>
      </dl>
    </section>
  );
}
