"use client";

import { useMemo } from "react";
import { Bench, type Sample } from "@/components/bench/bench";
import { Button } from "@/components/bench/buttons";
import { Peg, Pick } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useField } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { plural } from "@/lib/words";
import { infoOf, readSteps, stepKinds, workLines, writeSteps, type Step, type StepId } from "./logic";
import "./lines.css";

const START = writeSteps([
  { id: "trim", on: true, value: "" },
  { id: "empty", on: true, value: "" },
  { id: "unique", on: true, value: "" },
  { id: "sort", on: true, value: "" },
]);
const samples: Sample[] = [
  { label: "a messy list", fields: { steps: START, input: "  masala chai\nginger tea\n\nMasala chai\nfile10.txt\nfile2.txt\nginger tea\ncoffee  " } },
  { label: "a list for SQL", fields: { steps: writeSteps([{ id: "split", on: true, value: " " }, { id: "before", on: true, value: "'" }, { id: "after", on: true, value: "'" }, { id: "join", on: true, value: ", " }]), input: "PEN-01 BAG-07 NTE-12 CUP-03" } },
];

export default function LinesTool() {
  const [text] = useField("input");
  const [stack, setStack] = useField("steps", START);
  const steps = useMemo(() => readSteps(stack), [stack]);
  const { answer } = useWork("lines", workLines, { text, steps: stack });
  const save = (next: readonly Step[]) => setStack(writeSteps(next));
  const change = (at: number, more: Partial<Step>) => save(steps.map((step, i) => (i === at ? { ...step, ...more } : step)));
  const move = (at: number, by: number) => {
    const next = [...steps];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    save(next);
  };
  const output = answer?.output ?? "";

  return (
    <>
      <Bench samples={samples}>
        <div className="line-bench">
          <InputPane title="Your lines" placeholder="One thing per line." />
          <section aria-labelledby="stack-title" className="stack">
            <h2 id="stack-title">Steps</h2>
            <ol>
              {steps.map(({ id, on, value }, i) => {
                const { name, asks } = infoOf(id);
                return (
                  <li key={`${id}${i}`} data-off={!on || undefined}>
                    <Peg label={name} checked={on} onChange={(next) => change(i, { on: next })} />
                    <small>{text && on ? plural(answer?.counts[i] ?? 0, "line") : ""}</small>
                    {asks && <input className="tray font-mono" value={value} aria-label={`${name}: ${asks}`} placeholder={asks} onChange={(event) => change(i, { value: event.target.value })} spellCheck={false} />}
                    <span className="stack-moves">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move “${name}” up`}>
                        ↑
                      </button>
                      <button type="button" disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label={`Move “${name}” down`}>
                        ↓
                      </button>
                      <button type="button" onClick={() => save(steps.filter((_, at) => at !== i))} aria-label={`Remove “${name}”`}>
                        ×
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
            <Pick label="Add a step" value="" onChange={(id) => id && save([...steps, { id: id as StepId, on: true, value: infoOf(id as StepId).start ?? "" }])}>
              <option value="">Choose one</option>
              {(Object.keys(stepKinds) as StepId[]).map((id) => (
                <option key={id} value={id}>
                  {infoOf(id).name}
                </option>
              ))}
            </Pick>
            {steps.length > 0 && (
              <Button className="mt-3" onClick={() => save([])}>
                Remove all steps
              </Button>
            )}
          </section>
          <OutputPane title="Result" text={output} file="lines.txt" />
        </div>
      </Bench>
      <PassTo kind="text" text={output} first={["compare", "case", "json-csv"]} />
    </>
  );
}
