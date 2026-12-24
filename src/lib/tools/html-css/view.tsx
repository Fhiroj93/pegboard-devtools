"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { Savings } from "@/components/bench/savings";
import { useChoice, useField } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { formatMarkup, markupOf } from "./logic";

const layouts = { "2": "  ", "4": "    ", tab: "\t", small: null } as const;
type Layout = keyof typeof layouts;

const samples: Sample[] = [
  {
    label: "a page",
    fields: {
      input:
        '<main><h1>Rooms in Pune</h1><!-- the list comes from the server --><ul class="rooms"><li id="room"><a href="/rooms/12">Balcony room</a> <b>new</b><li id="room"><a href="/rooms/14">Quiet room</a><img src="quiet.jpg"></ul><section><p>Call <a href="tel:+910000000000">the desk</a> before you come.</section><style>.rooms{display:grid;gap:12px}.rooms li{padding:8px 0}</style></main>',
    },
  },
  { label: "a stylesheet", fields: { input: ".card{display:grid;gap:12px;color:#ffffff;margin:0 auto}\n.card:hover , .card:focus-within{transform:translateY( -2px )}\n\n.card h2{font-size:1.5rem\n  margin:0;}\n/* phones */\n@media (max-width: 600px){.card{grid-template-columns:1fr;opacity:0.95}}" } },
];

export default function MarkupTool() {
  const [text] = useField("input");
  const [layout, setLayout] = useChoice<Layout>("layout", ["2", "4", "tab", "small"]);
  const { answer, busy } = useWork("html-css", formatMarkup, { text, indent: layouts[layout] }, 80_000);
  const { output = "", trouble, remarks = [] } = answer ?? {};
  const kind = markupOf(text);
  const name = kind === "css" ? "CSS" : "HTML";

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <Choice
            label="Make it"
            value={layout}
            onChange={setLayout}
            options={[
              { value: "2", label: "Tidy, 2 spaces" },
              { value: "4", label: "Tidy, 4 spaces" },
              { value: "tab", label: "Tidy, tabs" },
              { value: "small", label: "Small" },
            ]}
          />
        }
      >
        <Panes>
          <InputPane title={text.trim() ? `Your ${name}` : "Your HTML or CSS"} label="Your HTML or CSS" trouble={trouble} accept=".html,.htm,.css,.svg,.vue,.txt" placeholder="Paste HTML or CSS here. Pegboard sees which one it is." />
          <OutputPane title="Result" text={output} language={kind === "css" ? "css" : "xml"} file={kind === "css" ? "styles.css" : "page.html"} type={`text/${kind}`} trouble={trouble} input={text} empty={busy ? "Tidying…" : "The result appears here."} />
        </Panes>
        {layout === "small" && <Savings before={text} after={output} />}
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind={kind} text={output} />
    </>
  );
}
