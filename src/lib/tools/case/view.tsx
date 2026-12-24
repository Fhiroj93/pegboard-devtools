"use client";

import { useDeferredValue, useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { CopyButton } from "@/components/bench/buttons";
import { InputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useField } from "@/components/bench/tool-context";
import { cases, convertLines, type CaseId } from "./logic";
import "./case.css";

const samples: Sample[] = [
  { label: "a heading", fields: { input: "How to brew chai in the rain: a guide" } },
  { label: "names from code", fields: { input: "userID\nXMLHttpRequest\nfirst_name\nMAX_RETRY_COUNT" } },
  { label: "accents", fields: { input: "Crème brûlée & Straßenbahn, 100% café" } },
];

export default function CaseTool() {
  const [text] = useField("input");
  const later = useDeferredValue(text);
  const results = useMemo(() => (Object.keys(cases) as CaseId[]).map((id) => ({ id, name: cases[id].name, text: convertLines(later, id) })), [later]);
  return (
    <>
      <Bench samples={samples}>
        <Panes className="case-panes">
          <InputPane title="Your text" wrapped placeholder="Type or paste. Each line is changed on its own." className="short-pane" />
          <ul className="cases" aria-label="All ways of writing">
            {results.map(({ id, name, text: result }) => (
              <li key={id}>
                <p>
                  <b>{name}</b>
                  <span>{result || "\u00a0"}</span>
                </p>
                <CopyButton text={result} disabled={!result} label={`Copy as ${name}`} />
              </li>
            ))}
          </ul>
        </Panes>
      </Bench>
      <PassTo kind="text" text={text} first={["lines", "url", "compare"]} />
    </>
  );
}
