"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Peg } from "@/components/bench/controls";
import { DirectionChoice, useDirection } from "@/components/bench/direction";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useField, useFlag } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { convertToml, guessTomlSide } from "./logic";

const names = { json: "JSON", toml: "TOML" } as const;

const samples: Sample[] = [
  {
    label: "a project file",
    fields: {
      from: "toml",
      input: `# The settings of a small Python project
[project]
name = "rain-gauge"
version = "1.10"
requires-python = ">=3.12"
released = 2026-03-14
dependencies = ["httpx>=0.28", "rich"]

[project.scripts]
gauge = "rain_gauge.main:run"

[[tool.gauge.stations]]
city = "Kochi"
height = 3.5

[[tool.gauge.stations]]
city = "Pune"
height = 560
`,
    },
  },
  { label: "JSON", fields: { from: "json", input: '{"title":"Shop","port":8080,"debug":false,"coupon":null,"database":{"host":"localhost","pool":{"size":5,"timeout":2.5}},"routes":[{"path":"/","page":"home"},{"path":"/cart","page":"cart"}]}' } },
];

export default function TomlTool() {
  const [text] = useField("input");
  const [sort, setSort] = useFlag("sort");
  const { from, to } = useDirection(["json", "toml"], guessTomlSide);
  const { answer, busy } = useWork("json-toml", convertToml, { text, from, sort });
  const { output = "", trouble, remarks = [] } = answer ?? {};

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <DirectionChoice names={names} from={from} result={output} />
            <Peg label="Sort keys" checked={sort} onChange={setSort} />
          </>
        }
      >
        <Panes>
          <InputPane title={names[from]} trouble={trouble} accept=".json,.toml,.txt" placeholder="Paste JSON or TOML here. Pegboard sees which one it is." />
          <OutputPane title={names[to]} text={output} language={to} file={`data.${to}`} type={to === "json" ? "application/json" : "application/toml"} trouble={trouble} input={text} empty={busy ? "Converting…" : `The ${names[to]} appears here.`} />
        </Panes>
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind={to} text={output} />
    </>
  );
}
