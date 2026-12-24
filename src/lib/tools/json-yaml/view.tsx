"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice, Peg } from "@/components/bench/controls";
import { DirectionChoice, useDirection } from "@/components/bench/direction";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { convertYaml, guessYamlSide } from "./logic";

const names = { json: "JSON", yaml: "YAML" } as const;

const samples: Sample[] = [
  {
    label: "a compose file",
    fields: {
      from: "yaml",
      input: `# A small shop, ready to start
x-common: &common
  restart: unless-stopped
  networks: [inside]

services:
  web:
    <<: *common
    image: "shop-web:3.10"
    ports:
      - "8080:80"
    environment:
      CITY: Hyderabad
      DEBUG: no
  db:
    <<: *common
    image: postgres:17
    volumes:
      - data:/var/lib/postgresql/data

networks:
  inside: {}
volumes:
  data: {}
`,
    },
  },
  { label: "JSON", fields: { from: "json", input: '{"name":"rain-gauge","version":"1.10","private":true,"country":"no","scripts":{"start":"node gauge.js","test":"vitest run"},"about":"Reads a sensor.\\nWrites one line per hour.\\n","tags":["rain","sensor"],"id":90071992547409931}' } },
  { label: "one with a mistake", fields: { from: "yaml", input: "title: Tea: the basics\nchapters:\n  - Leaves\n   - Water\n" } },
];

export default function YamlTool() {
  const [text] = useField("input");
  const [step, setStep] = useChoice("step", ["2", "4"]);
  const [sort, setSort] = useFlag("sort");
  const [quotes, setQuotes] = useFlag("quotes");
  const { from, to } = useDirection(["json", "yaml"], guessYamlSide);
  const { answer, busy } = useWork("json-yaml", convertYaml, { text, from, indent: Number(step), sort, quotes }, 60_000);
  const { output = "", trouble, remarks = [] } = answer ?? {};

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <DirectionChoice names={names} from={from} result={output} />
            <Choice
              label="Indent with"
              value={step}
              onChange={setStep}
              options={[
                { value: "2", label: "2 spaces" },
                { value: "4", label: "4 spaces" },
              ]}
            />
            <Peg label="Sort keys" checked={sort} onChange={setSort} />
            {to === "yaml" && <Peg label="Quotes everywhere" checked={quotes} onChange={setQuotes} />}
          </>
        }
      >
        <Panes>
          <InputPane title={names[from]} trouble={trouble} accept=".json,.yaml,.yml,.txt" placeholder="Paste JSON or YAML here. Pegboard sees which one it is." />
          <OutputPane title={names[to]} text={output} language={to} file={`data.${to}`} type={to === "json" ? "application/json" : "text/yaml"} trouble={trouble} input={text} empty={busy ? "Converting…" : `The ${names[to]} appears here.`} />
        </Panes>
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind={to} text={output} />
    </>
  );
}
