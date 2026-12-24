"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Peg, TextField } from "@/components/bench/controls";
import { DirectionChoice, useDirection } from "@/components/bench/direction";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useField, useFlag } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { convertXml, guessXmlSide } from "./logic";

const names = { json: "JSON", xml: "XML" } as const;

const samples: Sample[] = [
  { label: "XML", fields: { from: "xml", input: '<?xml version="1.0" encoding="UTF-8"?>\n<shop city="Hyderabad" open="true">\n  <item sku="PEN-01">\n    <title>Gel pen</title>\n    <price currency="INR">20</price>\n  </item>\n  <item sku="NTE-12">\n    <title>Notebook &amp; ruler</title>\n    <price currency="INR">280</price>\n  </item>\n  <phone/>\n</shop>' } },
  { label: "JSON", fields: { from: "json", root: "customers", input: '[{"@id":7,"name":"Asha Verma","full address":{"city":"Pune","pin":"411001"},"tags":["new","school"]},{"@id":8,"name":"Ravi & Sons","full address":{"city":"Kochi","pin":"682001"},"tags":[]}]' } },
];

export default function JsonXmlTool() {
  const [text] = useField("input");
  const [types, setTypes] = useFlag("types", true);
  const [root, setRoot] = useField("root", "root");
  const { from, to } = useDirection(["json", "xml"], guessXmlSide);
  const { answer, busy } = useWork("json-xml", convertXml, { text, from, types, root });
  const { output = "", trouble, remarks = [] } = answer ?? {};

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <DirectionChoice names={names} from={from} result={output} />
            {from === "xml" ? <Peg label="Turn 42 and true into values" checked={types} onChange={setTypes} /> : <TextField label="Name of the outer tag" mono value={root} onChange={setRoot} className="w-44" />}
          </>
        }
      >
        <Panes>
          <InputPane title={names[from]} trouble={trouble} accept=".json,.xml,.rss,.txt" placeholder="Paste JSON or XML here. Pegboard sees which one it is." />
          <OutputPane title={names[to]} text={output} language={to} file={`data.${to}`} type={`application/${to}`} trouble={trouble} input={text} empty={busy ? "Converting…" : `The ${names[to]} appears here.`} />
        </Panes>
        <Remarks items={remarks} title="Good to check" />
      </Bench>
      <PassTo kind={to} text={output} />
    </>
  );
}
