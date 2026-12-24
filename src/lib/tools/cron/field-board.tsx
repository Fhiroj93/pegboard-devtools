"use client";

import { HolePeg } from "@/components/bench/pegs";
import { dayNames, fields, monthNames } from "./logic";

const nameOf = (index: number, value: number) => (index === 3 ? monthNames[value - 1].slice(0, 3) : index === 4 ? dayNames[value].slice(0, 3) : String(value));

/** One field of the schedule on a piece of board. Every value is a hole, and a peg means "run then". */
export function FieldBoard({ index, values, source, onChange }: { index: number; values: readonly number[]; source: string; onChange: (values: number[]) => void }) {
  const { id, name, min, max } = fields[index];
  const every = values.length === max - min + 1;
  const flip = (value: number) => {
    // With every hole filled, a click means "only this one". That is what people want nearly every time.
    if (every) return onChange([value]);
    onChange(values.includes(value) ? values.filter((other) => other !== value) : [...values, value].sort((a, b) => a - b));
  };
  return (
    <section className={`cron-field cron-${id}`} aria-labelledby={`cron-${id}`}>
      <header>
        <h2 id={`cron-${id}`}>{name}</h2>
        <code>{source}</code>
        {!every && (
          <button type="button" className="word" onClick={() => onChange([])}>
            Every {id === "weekday" ? "weekday" : id}
          </button>
        )}
      </header>
      <div className="cron-pegs" data-every={every || undefined}>
        {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((value) => (
          <span key={value} className="bit">
            <HolePeg on={values.includes(value)} label={`${name} ${nameOf(index, value)}`} onFlip={() => flip(value)} />
            <small aria-hidden>{nameOf(index, value)}</small>
          </span>
        ))}
      </div>
    </section>
  );
}
