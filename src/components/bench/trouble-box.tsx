"use client";

import { offsetOf, type Trouble } from "@/lib/outcome";
import { Button } from "./buttons";
import { useMainField } from "./tool-context";
import { LINE } from "./use-line-window";

/** How much of a long line is shown around the spot. */
const AROUND = 26;

/** Puts the cursor on one character and brings its line into view. */
export function selectAt(field: HTMLTextAreaElement, line: number, column: number) {
  const offset = offsetOf(field.value, line, column);
  field.focus();
  field.setSelectionRange(offset, Math.min(field.value.length, offset + 1));
  field.scrollTop = Math.max(0, (line - 5) * LINE);
}

/** Says what went wrong, shows the exact character, and takes you there. */
export function TroubleBox({ trouble, input }: { trouble: Trouble; input?: string }) {
  const field = useMainField();
  const { message, hint, line, column = 1 } = trouble;

  const show = () => {
    if (field.current && line) selectAt(field.current, line, column);
  };

  return (
    <div className="trouble" role="alert">
      <svg className="trouble-cross" viewBox="0 0 20 20" aria-hidden focusable="false">
        <path d="M3 3l14 14M17 3L3 17" />
      </svg>
      <div className="min-w-0">
        <p className="trouble-message">{message}</p>
        {line && input !== undefined && <Excerpt text={input} line={line} column={column} />}
        {hint && <p className="trouble-hint">{hint}</p>}
        {line && (
          <Button onClick={show} className="mt-3">
            Go to line {line}
          </Button>
        )}
      </div>
    </div>
  );
}

function Excerpt({ text, line, column }: { text: string; line: number; column: number }) {
  const start = offsetOf(text, line);
  const next = text.indexOf("\n", start);
  const whole = text.slice(start, next === -1 ? undefined : next).slice(0, column + 200);
  const at = Math.min(column - 1, whole.length);
  const from = Math.max(0, at - AROUND);
  return (
    <p className="trouble-place">
      <span className="trouble-line">
        Line {line}, column {column}
      </span>
      <code>
        {from > 0 && "…"}
        {whole.slice(from, at)}
        <mark>{whole[at] ?? "end of line"}</mark>
        {whole.slice(at + 1, at + 1 + AROUND)}
        {whole.length > at + 1 + AROUND && "…"}
      </code>
    </p>
  );
}
