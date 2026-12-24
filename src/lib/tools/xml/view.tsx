"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice, Peg, TextField } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { plural } from "@/lib/words";
import { lookUpXml } from "@/lib/xml/lookup";
import { formatXml } from "./logic";

const layouts = { "2": "  ", "4": "    ", tab: "\t", line: null } as const;
type Layout = keyof typeof layouts;

const samples: Sample[] = [
  {
    label: "a feed",
    fields: {
      path: "//item[price < 300]/title",
      input:
        '<?xml version="1.0" encoding="UTF-8"?><shop city="Hyderabad"><!-- the shelf by the window --><item sku="PEN-01"><title>Gel pen</title><price currency="INR">20</price><stock/></item><item sku="NTE-12"><title>Notebook &amp; ruler</title><price currency="INR">280</price><about>Has <b>120</b> ruled pages.</about></item><item sku="BAG-07"><title>Canvas bag</title><price currency="INR">450</price></item></shop>',
    },
  },
  { label: "one with a mistake", fields: { path: "", input: "<order>\n  <customer>Asha Verma</customer>\n  <items>\n    <item>Gel pen</item>\n    <item>Notebook</items>\n  </items>\n</order>" } },
];

export default function XmlTool() {
  const [text] = useField("input");
  const [layout, setLayout] = useChoice<Layout>("layout", ["2", "4", "tab", "line"]);
  const [bare, setBare] = useFlag("bare");
  const [breakAttributes, setBreak] = useFlag("break", true);
  const [path, setPath] = useField("path");
  const { answer, busy } = useWork("xml", formatXml, { text, indent: layouts[layout], bare, breakAttributes });
  const { output = "", trouble, summary } = answer ?? {};

  const asked = path.trim() && output ? path : "";
  const found = useMemo(() => (asked ? lookUpXml(output, asked) : null), [asked, output]);
  const shown = found?.value ? found.value.join("\n") : found ? "" : output;

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice
              label="Indent with"
              value={layout}
              onChange={setLayout}
              options={[
                { value: "2", label: "2 spaces" },
                { value: "4", label: "4 spaces" },
                { value: "tab", label: "Tab" },
                { value: "line", label: "Nothing, one line" },
              ]}
            />
            <Peg label="Break long tags" checked={breakAttributes} onChange={setBreak} disabled={layout === "line"} />
            <Peg label="Drop comments" checked={bare} onChange={setBare} />
          </>
        }
      >
        <Panes>
          <InputPane title="Your XML" trouble={trouble} accept=".xml,.svg,.rss,.atom,.xsd,.xsl,.plist,.kml,.gpx,.txt,application/xml,text/xml" placeholder="Paste XML here, or drop a file. <like><this/></like>" />
          <OutputPane
            title={found?.value ? plural(found.value.length, "match", "matches") : "Result"}
            text={shown}
            language="xml"
            file={found?.value ? "matches.xml" : layout === "line" ? "data.min.xml" : "data.xml"}
            type="application/xml"
            trouble={trouble}
            input={text}
            empty={busy ? "Reading…" : found?.trouble ? "Finish the path, and the matches appear here." : found ? "Nothing in this document fits the path." : "The formatted XML appears here."}
          />
        </Panes>
        <div className="under">
          <TextField label="Look something up" mono value={path} onChange={setPath} placeholder="//item/title" wrong={found?.trouble?.message} hint="An XPath, such as //item/title, //item/@sku, //item[price > 100] or count(//item)." />
          <p className="under-status" role="status">
            {output && `Well formed. ${summary}.`}
          </p>
        </div>
      </Bench>
      <PassTo kind={output.startsWith("<svg") ? "svg" : "xml"} text={output} first={["json-xml", "compare"]} />
    </>
  );
}
