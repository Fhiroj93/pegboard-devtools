"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice, Peg, TextField } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { Savings } from "@/components/bench/savings";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { svgUri } from "@/lib/bytes/data-uri";
import { pascal } from "@/lib/text/names";
import { useWork } from "@/lib/worker/use-work";
import { convertSvg } from "./logic";
import "./svg-jsx.css";

const samples: Sample[] = [
  {
    label: "an icon from a drawing program",
    fields: {
      name: "umbrella",
      input: `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Some Drawing Program 12.0 -->
<svg id="Layer_1" data-name="Layer 1" width="24" height="24" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1">
  <metadata>created 2026-03-14</metadata>
  <defs></defs>
  <g id="umbrella" stroke-linecap="round" stroke-linejoin="round">
    <path id="roof" d="M2.250000,12.500000 C2.250000,7.115223 6.615223,2.750000 12.000000,2.750000 C17.384776,2.750000 21.750000,7.115223 21.750000,12.500000 Z" style="fill:none;stroke:#1a2b3c;stroke-width:1.5"/>
    <path id="stick" d="M12.000000,12.500000 L12.000000,19.250000 C12.000000,20.354569 11.104569,21.250000 10.000000,21.250000 C8.895430,21.250000 8.000000,20.354569 8.000000,19.250000" fill="none" stroke="#1a2b3c" stroke-width="1.5"/>
  </g>
</svg>`,
    },
  },
];

const sizes = [16, 24, 48, 96] as const;

/** The picture in the sizes that icons have, on both backgrounds. As an image, so nothing in it can run. */
function Proof({ svg, name }: { svg: string; name: string }) {
  return (
    <div className="proof" aria-label="How it looks" role="group">
      {(["#1c1a17", "#f2f3f0"] as const).map((ink) => (
        <div key={ink} style={{ color: ink, background: ink === "#1c1a17" ? "#f2f3f0" : "#1c1a17" }}>
          {sizes.map((size) => (
            // A picture that is made in the browser has no address that next/image could work with.
            // eslint-disable-next-line @next/next/no-img-element
            <img key={size} src={svgUri(svg.replaceAll("currentColor", ink))} width={size} height={size} alt={`${name}, ${size} pixels`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function SvgTool() {
  const [text] = useField("input");
  const [output, setOutput] = useChoice("output", ["tsx", "jsx", "svg"]);
  const [name, setName] = useField("name", "Icon");
  const [currentColour, setCurrent] = useFlag("current", true);
  const [fluid, setFluid] = useFlag("fluid", true);
  const [round, setRound] = useFlag("round", true);
  const { answer, busy } = useWork("svg-jsx", convertSvg, { text, output, name, currentColour, fluid, round });
  const { output: result = "", svg = "", trouble, remarks = [] } = answer ?? {};
  const component = pascal(name) || "Icon";

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice
              label="Give me"
              value={output}
              onChange={setOutput}
              options={[
                { value: "tsx", label: "TypeScript" },
                { value: "jsx", label: "JavaScript" },
                { value: "svg", label: "Clean SVG" },
              ]}
            />
            {output !== "svg" && <TextField label="Name" mono value={name} onChange={setName} className="w-40" />}
            <Peg label="Colour of the text" checked={currentColour} onChange={setCurrent} />
            <Peg label="Size of the text" checked={fluid} onChange={setFluid} />
            <Peg label="Round long decimals" checked={round} onChange={setRound} />
          </>
        }
      >
        <Panes>
          <InputPane title="Your SVG" trouble={trouble} accept=".svg" placeholder="Paste the code of an SVG here, or drop the file." />
          <OutputPane title={output === "svg" ? "Clean SVG" : `<${component} />`} text={result} language={output === "svg" ? "xml" : "typescript"} file={`${output === "svg" ? "icon" : component}.${output}`} type={output === "svg" ? "image/svg+xml" : "text/plain"} trouble={trouble} input={text} empty={busy ? "Cleaning…" : "The component appears here."} />
        </Panes>
        {svg && <Proof svg={svg} name={component} />}
        {output === "svg" && <Savings before={text} after={result} />}
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind="svg" text={svg} />
    </>
  );
}
