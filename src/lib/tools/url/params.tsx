"use client";

import { useState } from "react";
import { Button, CopyButton } from "@/components/bench/buttons";
import { Peg } from "@/components/bench/controls";
import { nestedUrl, writeParam, type Param } from "./logic";
import { trackerNote } from "./trackers";

interface ParamsProps {
  params: readonly Param[];
  onChange: (next: Param[]) => void;
  /** Takes an address out of a parameter and opens it on this bench. */
  onOpen: (address: string) => void;
}

/** The part after the question mark as a table. Rows can be changed, switched off, added and removed. */
export function Params({ params, onChange, onOpen }: ParamsProps) {
  const [parked, setParked] = useState<readonly { at: number; param: Param }[]>([]);
  const rows = params.map((param) => ({ param, on: true }));
  for (const { at, param } of [...parked].sort((a, b) => a.at - b.at)) rows.splice(at, 0, { param, on: false });

  const save = (next: typeof rows) => {
    setParked(next.flatMap(({ param, on }, at) => (on ? [] : [{ at, param }])));
    onChange(next.filter(({ on }) => on).map(({ param }) => param));
  };
  const change = (at: number, name: string, value: string) => save(rows.map((row, i) => (i === at ? { ...row, param: { name, value, raw: writeParam(name, value) } } : row)));
  const trackers = rows.filter(({ param, on }) => on && trackerNote(param.name)).length;

  return (
    <section className="params" aria-labelledby="params-title">
      <header>
        <h2 id="params-title">Parameters</h2>
        <div className="pane-actions">
          {trackers > 0 && (
            <Button main onClick={() => save(rows.filter(({ param }) => !trackerNote(param.name)))}>
              Remove the trackers
            </Button>
          )}
          <Button onClick={() => save([...rows, { param: { name: "name", value: "value", raw: "name=value" }, on: true }])}>Add one</Button>
          <CopyButton text={() => JSON.stringify(Object.fromEntries(params.map(({ name, value }) => [name, value])), null, 2)} disabled={!params.length}>
            Copy as JSON
          </CopyButton>
        </div>
      </header>
      {rows.length === 0 && <p>This address has no parameters yet.</p>}
      <ul>
        {rows.map(({ param: { name, value }, on }, i) => {
          const note = trackerNote(name);
          const inside = nestedUrl(value);
          return (
            <li key={i} data-off={!on || undefined}>
              <Peg label={<span className="sr-only">Use {name || "this parameter"}</span>} checked={on} onChange={() => save(rows.map((row, at) => (at === i ? { ...row, on: !row.on } : row)))} />
              <input className="tray font-mono" value={name} aria-label={`Name of parameter ${i + 1}`} onChange={(event) => change(i, event.target.value, value)} spellCheck={false} autoCapitalize="off" />
              <input className="tray font-mono" value={value} aria-label={`Value of ${name || `parameter ${i + 1}`}`} onChange={(event) => change(i, name, event.target.value)} spellCheck={false} autoCapitalize="off" />
              <Button aria-label={`Remove ${name || `parameter ${i + 1}`}`} onClick={() => save(rows.filter((_, at) => at !== i))}>
                Remove
              </Button>
              {(note || inside) && (
                <p>
                  {note && `Tracker: ${note}. `}
                  {inside && (
                    <button type="button" className="word" onClick={() => onOpen(inside)}>
                      There is an address inside. Open it.
                    </button>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
