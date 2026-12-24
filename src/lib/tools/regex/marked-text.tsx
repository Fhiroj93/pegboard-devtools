"use client";

import { useRef, type ReactNode } from "react";
import { useEarlyText } from "@/components/bench/use-early-text";
import type { Match } from "./run";

interface MarkedTextProps {
  text: string;
  onChange: (next: string) => void;
  matches: readonly Match[];
  /** The match the pointer is on in the list. */
  chosen: number | null;
}

/** A text field with the matches lit up behind the letters. Both layers have the same size, so they never drift apart. */
export function MarkedText({ text, onChange, matches, chosen }: MarkedTextProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEarlyText(field, text, onChange);
  const parts: ReactNode[] = [];
  let from = 0;
  matches.forEach(({ start, end }, i) => {
    parts.push(text.slice(from, start), <mark key={i} data-odd={i % 2 || undefined} data-empty={start === end || undefined} data-chosen={chosen === i || undefined}>{text.slice(start, end)}</mark>);
    from = end;
  });
  parts.push(text.slice(from));
  return (
    <div className="marked tray-deep">
      <div className="marked-all">
        <div className="marked-back" aria-hidden>
          {parts}
          {"\n"}
        </div>
        <textarea ref={field} className="marked-field" value={text} onChange={(event) => onChange(event.target.value)} aria-label="Text to search in" placeholder="Text to search in" spellCheck={false} autoComplete="off" autoCapitalize="off" />
      </div>
    </div>
  );
}
