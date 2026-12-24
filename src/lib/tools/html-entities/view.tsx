"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice } from "@/components/bench/controls";
import { ModeChoice, SwapButton, useMode } from "@/components/bench/direction";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField } from "@/components/bench/tool-context";
import { decodeEntities, encodeEntities, guessEntities, remarksAbout, type Form, type Reach } from "./logic";
import { EntityTable } from "./table";

const samples: Sample[] = [
  { label: "a line of code", fields: { input: '<a href="/tea?hot=yes&size=2">Tea & biscuits – ₹40</a>', mode: "encode" } },
  { label: "text from a feed", fields: { input: "Caf&eacute; &amp; bar &mdash; open 24&#160;hours &#8377;&hearts; &NotEqualTilde;", mode: "decode" } },
  { label: "encoded twice", fields: { input: "5 &amp;lt; 7 &amp;amp;&amp;amp; 7 &amp;gt; 5", mode: "decode" } },
];

/** The browser's own parser knows all 2,231 names of HTML 5. A single name is given to it, never the visitor's text. */
function askBrowser(name: string): string | null {
  const sign = new DOMParser().parseFromString(`&${name};`, "text/html").body.textContent ?? "";
  return sign.endsWith(";") ? null : sign;
}

export default function EntitiesTool() {
  const [text] = useField("input");
  const mode = useMode(guessEntities);
  const [reach, setReach] = useChoice<Reach>("reach", ["needed", "foreign", "all"]);
  const [form, setForm] = useChoice<Form>("form", ["names", "decimal", "hex"]);
  const decoded = useMemo(() => (mode === "decode" ? decodeEntities(text, askBrowser) : null), [mode, text]);
  const output = useMemo(() => decoded?.output ?? encodeEntities(text, reach, form), [decoded, text, reach, form]);

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <ModeChoice mode={mode} />
            {mode === "encode" && (
              <>
                <Choice
                  label="Replace"
                  value={reach}
                  onChange={setReach}
                  options={[
                    { value: "needed", label: "What breaks HTML" },
                    { value: "foreign", label: "All but plain ASCII" },
                    { value: "all", label: "Everything" },
                  ]}
                />
                <Choice
                  label="Write as"
                  value={form}
                  onChange={setForm}
                  options={[
                    { value: "names", label: "&amp;" },
                    { value: "decimal", label: "&#38;" },
                    { value: "hex", label: "&#x26;" },
                  ]}
                />
              </>
            )}
          </>
        }
      >
        <Panes>
          <InputPane title={mode === "encode" ? "Text" : "With entities"} wrapped placeholder="Paste text or HTML." />
          <OutputPane wrapped title={mode === "encode" ? "Safe for HTML" : "Text"} text={output} language={mode === "encode" ? "xml" : "text"} file="text.txt" actions={<SwapButton mode={mode} result={output} />} />
        </Panes>
        {decoded && <Remarks items={remarksAbout(text, decoded)} />}
        <EntityTable />
      </Bench>
      <PassTo kind={mode === "encode" ? "html-entities" : "html"} text={output} first={["html-css", "url"]} />
    </>
  );
}
