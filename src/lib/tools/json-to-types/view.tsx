"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice, Peg, TextField } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import type { Language } from "@/lib/text/highlight";
import { snake } from "@/lib/text/names";
import { useWork } from "@/lib/worker/use-work";
import { targets, writeTypes, type Target } from "./logic";
import type { PythonStyle } from "./python";

const files: Record<Target, { language: Language; ending: string }> = {
  typescript: { language: "typescript", ending: "ts" },
  zod: { language: "typescript", ending: "ts" },
  python: { language: "python", ending: "py" },
  go: { language: "go", ending: "go" },
  schema: { language: "json", ending: "schema.json" },
};

const samples: Sample[] = [
  {
    label: "an order",
    fields: {
      root: "Order",
      input: `{
  "id": 1042,
  "placed": "2026-03-14T09:30:00+05:30",
  "customer": { "name": "Ravi Kumar", "email": "ravi@example.com", "address": { "city": "Hyderabad", "pin": "500001" } },
  "pickup": { "city": "Pune", "pin": "411001" },
  "items": [
    { "sku": "PEN-01", "price": 20, "qty": 5, "state": "packed" },
    { "sku": "BAG-07", "price": 450.5, "qty": 1, "state": "packed", "note": "Blue one" },
    { "sku": "NTE-12", "price": 80, "qty": 3, "state": "missing", "note": null },
    { "sku": "INK-02", "price": 35, "qty": 2, "state": "packed" }
  ],
  "stock": { "10421": 14, "10422": 0 },
  "paid": true
}`,
    },
  },
  { label: "a list of users", fields: { root: "Users", input: '[{"id":"3f0c1c1e-7a52-4c1c-9d3c-2f6d1f0a9b11","name":"Asha","last-login":"2026-01-31"},{"id":"9b2d7a34-1f0e-4d7e-8a11-5c9e0d2b7f42","name":"Zoya","last-login":null,"admin":true}]' } },
];

export default function TypesTool() {
  const [text] = useField("input");
  const [target, setTarget] = useChoice<Target>("target", ["typescript", "zod", "python", "go", "schema"]);
  const [python, setPython] = useChoice<PythonStyle>("python", ["pydantic", "dataclass", "typeddict"]);
  const [root, setRoot] = useField("root", "Root");
  const [formats, setFormats] = useFlag("formats", true);
  const [choices, setChoices] = useFlag("choices", true);
  const { answer, busy } = useWork("json-to-types", writeTypes, { text, target, python, root, formats, choices });
  const { output = "", trouble } = answer ?? {};
  const { language, ending } = files[target];

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice label="Write" value={target} onChange={setTarget} options={(Object.keys(targets) as Target[]).map((value) => ({ value, label: targets[value] }))} />
            {target === "python" && (
              <Choice
                label="With"
                value={python}
                onChange={setPython}
                options={[
                  { value: "pydantic", label: "Pydantic" },
                  { value: "dataclass", label: "dataclass" },
                  { value: "typeddict", label: "TypedDict" },
                ]}
              />
            )}
            <TextField label="Name" mono value={root} onChange={setRoot} className="w-40" />
            <Peg label="Find dates and addresses" checked={formats} onChange={setFormats} />
            <Peg label="Repeated words become a choice" checked={choices} onChange={setChoices} />
          </>
        }
      >
        <Panes>
          <InputPane title="An example as JSON" trouble={trouble} accept=".json,.jsonl,.txt" placeholder="Paste an answer from an API. More examples in a list make better types." />
          <OutputPane title={targets[target]} text={output} language={language} file={`${snake(root) || "root"}.${ending}`} trouble={trouble} input={text} empty={busy ? "Reading…" : "The types appear here."} />
        </Panes>
      </Bench>
      <PassTo kind="json" text={text} />
    </>
  );
}
