"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CodeEditor } from "@/components/bench/code-editor";
import { CodeView } from "@/components/bench/code-view";
import { HungPlate } from "@/components/board/hung-plate";
import { useClearHoles } from "@/components/board/use-clear-holes";
import { useRattle } from "@/components/board/use-rattle";
import { hangIn } from "@/lib/board/hang";
import { scan } from "@/lib/json/scan";
import { printAll } from "@/lib/json/print";
import { handOver } from "@/lib/store/bench";
import { workBase64 } from "@/lib/tools/base64/logic";
import { inferShape } from "@/lib/tools/json-to-types/infer";
import { writeTypeScript } from "@/lib/tools/json-to-types/typescript";
import { tools, type BuiltId } from "@/lib/tools/registry";
import "@/components/bench/bench.css";
import "./chain.css";

const START = `{
  "city": "Pune",
  "rain": true,
  "degrees": 24.5,
  "stations": [
    { "name": "Shivajinagar", "mm": 12 },
    { "name": "Hadapsar", "mm": 7 }
  ]
}`;

const ROWS = 3;
const MOST_COLUMNS = 6;
/** Rows of holes that the lowest of the three plates needs, so the fields below start at one height. */
const DEEP = Math.max(...(["base64", "json", "json-to-types"] as const).map((id) => hangIn(id, ROWS, MOST_COLUMNS).rows));

const encode = (text: string) => workBase64({ text, mode: "encode", urlSafe: false, wrap: false, each: false }).output;
const decode = (text: string) => workBase64({ text, mode: "decode", urlSafe: false, wrap: false, each: false });

function toTypes(json: string) {
  const { value, trouble } = scan(json);
  if (!value) return { types: "", line: json.trim() ? (trouble?.line ?? 1) : null };
  return { types: writeTypeScript(inferShape(value, { root: "Weather", formats: false, choices: false }), "Weather"), line: null };
}

/** What comes out of the decoder, tidied up when it is JSON. */
function fromBase64(text: string) {
  const { output, bytes, trouble } = decode(text);
  if (trouble) return { json: "", trouble: trouble.message };
  if (bytes) return { json: "", trouble: "There is no text inside." };
  const { value } = scan(output);
  return { json: value ? printAll(value, { indent: "  " }) : output, trouble: null };
}

/** Three tools in a row, all working. A change in the first two runs along the painted arrows to the others. */
export function Chain() {
  const root = useRef<HTMLDivElement>(null);
  const [coded, setCoded] = useState(() => encode(START));
  const [json, setJson] = useState(START);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [runs, setRuns] = useState({ first: 0, second: 0, back: false });
  const { types, line } = toTypes(json);
  useRattle(root);
  useClearHoles(root);

  const onCoded = (next: string) => {
    const result = fromBase64(next);
    setCoded(next);
    setTrouble(result.trouble);
    if (!result.trouble) setJson(result.json);
    setRuns(({ first, second }) => ({ first: first + 1, second: result.trouble ? second : second + 1, back: false }));
  };
  const onJson = (next: string) => {
    setJson(next);
    setCoded(encode(next));
    setTrouble(null);
    setRuns(({ first, second }) => ({ first: first + 1, second: second + 1, back: true }));
  };

  return (
    <>
      <div className="saw" aria-hidden />
      <section className="board swap chain" aria-labelledby="chain-title">
        <div className="board-inner" ref={root}>
          <div className="holes" />
          <div className="chain-words">
            <h2 id="chain-title" data-clear="">
              One result feeds the next tool
            </h2>
            <p data-clear="">Change the Base64 or the JSON here and watch the others follow. Every tool passes its result on like this, so you copy and paste less.</p>
          </div>
          <ol className="chain-row" style={{ "--deep": DEEP } as CSSProperties}>
            <Station id="base64" text={coded} run={runs.first} back={runs.back} note={trouble}>
              <CodeEditor label="Base64" value={coded} onChange={onCoded} wrap="on" maxLength={4000} />
            </Station>
            <Station id="json" text={json} run={runs.second} note={line ? `Line ${line} is not JSON yet.` : null}>
              <CodeEditor label="JSON" value={json} onChange={onJson} wrongLine={line} maxLength={4000} />
            </Station>
            <Station id="json-to-types" text={json}>
              <CodeView label="TypeScript" text={types} language="typescript" />
            </Station>
          </ol>
        </div>
      </section>
    </>
  );
}

interface StationProps {
  id: BuiltId;
  /** What goes along when the visitor opens this tool. */
  text: string;
  /** Counts how often something ran along the arrow behind this station. */
  run?: number;
  back?: boolean;
  note?: string | null;
  children: ReactNode;
}

function Station({ id, text, run, back = false, note = null, children }: StationProps) {
  return (
    <li className="station">
      <div className="station-head">
        <Link href={`/${id}`} prefetch={false} className="station-link" onClick={() => handOver(id, { text, file: null })} draggable={false} aria-label={`Open ${tools[id].name} with this`}>
          <HungPlate id={id} rows={ROWS} maxColumns={MOST_COLUMNS} />
        </Link>
        {run !== undefined && (
          <svg className="arrow" viewBox="0 0 200 40" preserveAspectRatio="xMaxYMid slice" aria-hidden focusable="false">
            <path className="arrow-paint" d={ARROW} />
            {run > 0 && <path key={run} className="arrow-run" data-back={back || undefined} d={ARROW} />}
          </svg>
        )}
      </div>
      <h3>{tools[id].name}</h3>
      {children}
      <p className="station-note" role="status">
        {note}
      </p>
    </li>
  );
}

const ARROW = "M-600 14H164V2L198 20L164 38V26H-600Z";
