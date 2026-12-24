"use client";

import { useState } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button, CopyButton } from "@/components/bench/buttons";
import { CodeView } from "@/components/bench/code-view";
import { Choice, Peg, TextField } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { print, printAll } from "@/lib/json/print";
import { pathTo } from "@/lib/json/query";
import { repair, type Repair } from "@/lib/json/repair";
import { scan } from "@/lib/json/scan";
import { useJson } from "@/lib/json/use-json";
import { listWords, plural } from "@/lib/words";
import { JsonTree } from "./tree";
import "./json.css";

const layouts = { "2": "  ", "4": "    ", tab: "\t", line: null } as const;
type Layout = keyof typeof layouts;

const samples: Sample[] = [
  {
    label: "an order",
    fields: {
      path: "",
      input:
        '{"order":1042,"placed":"2026-03-14T09:30:00+05:30","customer":{"name":"Ravi Kumar","city":"Hyderabad","phone":null},"items":[{"sku":"PEN-01","title":"Gel pen","price":20,"qty":5},{"sku":"BAG-07","title":"Canvas bag","price":450.50,"qty":1},{"sku":"NTE-12","title":"Notebook, ruled","price":80,"qty":3}],"paid":true,"reference":90071992547409931}',
    },
  },
  { label: "one with mistakes", fields: { path: "", input: "{\n  name: 'Asha',   // the editor\n  \"roles\": [\"editor\", \"admin\",],\n  \"active\": True\n}" } },
  { label: "a lookup", fields: { path: "$.shelves[*].books[?(@.price < 300)].title", input: '{"shelves":[{"topic":"Python","books":[{"title":"First steps","price":250},{"title":"Deep end","price":900}]},{"topic":"Design","books":[{"title":"Grids by hand","price":280}]}]}' } },
];

export default function JsonTool() {
  const [text, setText] = useField("input");
  const [layout, setLayout] = useChoice<Layout>("layout", ["2", "4", "tab", "line"]);
  const [sort, setSort] = useFlag("sort");
  const [view, setView] = useChoice("view", ["text", "tree"]);
  const [path, setPath] = useField("path");
  const [picked, setPicked] = useState<{ text: string; node: number } | null>(null);
  const [mended, setMended] = useState<Repair | null>(null);
  const options = { indent: layouts[layout], sort };
  const { doc, output, trouble, pathTrouble, matches, summary, busy } = useJson({ text, path, ...options });
  const node = doc && picked?.text === text && picked.node < doc.count ? picked.node : null;

  const fix = () => {
    const made = repair(text);
    const read = made && scan(made.text).value;
    if (!made || !read) return setMended({ text, changes: [] });
    const pretty = printAll(read, { indent: "  " });
    setText(pretty);
    setMended({ text: pretty, changes: made.changes });
  };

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
            <Peg label="Sort keys" checked={sort} onChange={setSort} />
          </>
        }
      >
        <Panes>
          <InputPane title="Your JSON" trouble={trouble} accept=".json,.jsonl,.geojson,.txt,application/json" placeholder='Paste JSON here, or drop a file. {"like": "this"}' actions={trouble && <Button main onClick={fix}>Try to fix it</Button>} />
          <OutputPane
            title={matches ? plural(matches.length, "match", "matches") : "Result"}
            text={output}
            language="json"
            file={matches ? "matches.json" : layout === "line" ? "data.min.json" : "data.json"}
            type="application/json"
            trouble={trouble}
            input={text}
            empty={busy ? "Reading…" : pathTrouble ? "Finish the path, and the matches appear here." : "The formatted JSON appears here."}
            actions={
              <Choice
                quiet
                label="Show as"
                value={view}
                onChange={setView}
                options={[
                  { value: "text", label: "Text" },
                  { value: "tree", label: "Tree" },
                ]}
              />
            }
          >
            {view === "tree" && doc ? <JsonTree key={doc.count} doc={doc} matches={matches} selected={node} onSelect={(next) => setPicked({ text, node: next })} /> : <CodeView text={output} language="json" label="Formatted JSON" />}
          </OutputPane>
        </Panes>
        <div className="under">
          <TextField label="Look something up" mono value={path} onChange={setPath} placeholder="$.items[*].price" wrong={pathTrouble?.message} hint="A path such as $.items[0].title, $..price for every price, or $.items[?(@.price > 100)]." />
          <div className="under-status" role="status">
            {mended && (mended.text === text || !mended.changes.length) ? (
              <p>{mended.changes.length ? `Fixed: ${listWords(mended.changes)}.` : "This one needs a human. The message shows where to start."}</p>
            ) : node !== null && doc ? (
              <>
                <p>
                  <code>{pathTo(doc, node)}</code>
                </p>
                <CopyButton text={pathTo(doc, node)}>Copy path</CopyButton>
                <CopyButton text={() => print(doc, node, options)}>Copy value</CopyButton>
              </>
            ) : (
              doc && <p>{`Valid. ${summary}.`}</p>
            )}
          </div>
        </div>
      </Bench>
      <PassTo kind="json" text={output} />
    </>
  );
}
