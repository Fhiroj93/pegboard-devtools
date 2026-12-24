"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button, CopyButton, DownloadButton } from "@/components/bench/buttons";
import { Choice, Peg } from "@/components/bench/controls";
import { InputPane, Pane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { useMedia } from "@/lib/store/media";
import { useWork } from "@/lib/worker/use-work";
import { plural } from "@/lib/words";
import { Changes } from "./changes";
import { compare, fold, writePatch } from "./logic";
import "./compare.css";

const samples: Sample[] = [
  {
    label: "two versions of a function",
    fields: {
      json: "no",
      input: "export function priceOf(item) {\n  const tax = 0.18;\n  let price = item.price;\n  if (item.gift) price += 20;\n  return price * (1 + tax);\n}",
      other: "export function priceOf(item, tax = 0.18) {\n  let price = item.price * item.count;\n  if (item.gift) price += 25;\n  // Shops round to full rupees.\n  return Math.round(price * (1 + tax));\n}",
    },
  },
  { label: "JSON in another order", fields: { json: "yes", input: '{"name":"Asha","city":"Pune","tags":["a","b"]}', other: '{"tags":["a","c"],"city":"Pune","name":"Asha"}' } },
];

export default function CompareTool() {
  const [before, setBefore] = useField("input");
  const [after, setAfter] = useField("other");
  const narrow = useMedia("(max-width: 699.98px)");
  const [view, setView] = useChoice("view", ["split", "inline"], narrow ? "inline" : "split");
  const [ignoreSpace, setIgnoreSpace] = useFlag("space");
  const [ignoreCase, setIgnoreCase] = useFlag("case");
  const [asJson, setAsJson] = useFlag("json");
  const [all, setAll] = useFlag("all");
  const { answer, busy } = useWork("compare", compare, { before, after, ignoreSpace, ignoreCase, asJson }, 40_000);
  const rows = answer?.rows;
  const shown = useMemo(() => (rows ? (all ? rows : fold(rows)) : []), [rows, all]);
  const both = before !== "" && after !== "";
  const equal = answer && !answer.added && !answer.removed;

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice
              label="Show"
              value={view}
              onChange={setView}
              options={[
                { value: "split", label: "Side by side" },
                { value: "inline", label: "In one column" },
              ]}
            />
            <Peg label="Ignore spaces" checked={ignoreSpace} onChange={setIgnoreSpace} />
            <Peg label="Ignore big and small letters" checked={ignoreCase} onChange={setIgnoreCase} />
            <Peg label="Compare as JSON" checked={asJson} onChange={setAsJson} />
          </>
        }
      >
        <Panes>
          <InputPane title="Before" className="short-pane" placeholder="The old text" />
          <InputPane
            title="After"
            name="other"
            className="short-pane"
            placeholder="The new text"
            actions={
              <Button
                disabled={!before && !after}
                onClick={() => {
                  setBefore(after);
                  setAfter(before);
                }}
              >
                Swap
              </Button>
            }
          />
        </Panes>
        <Pane
          className="mt-6"
          title={!both ? "What changed" : busy ? "Comparing…" : answer?.notJson ? "Not JSON" : equal ? "No difference" : `${plural(answer!.added, "line")} added, ${plural(answer!.removed, "line")} removed`}
          actions={
            <>
              <Peg label="Show every line" checked={all} onChange={setAll} />
              <DownloadButton name="changes.patch" content={() => writePatch(answer!.rows)} disabled={!both || !answer || Boolean(equal)}>
                Save as patch
              </DownloadButton>
              <CopyButton text={() => writePatch(answer!.rows)} disabled={!both || !answer || Boolean(equal)}>
                Copy patch
              </CopyButton>
            </>
          }
        >
          {!both ? (
            <p className="pane-empty tray-deep">Fill both sides. The changes appear here, down to the single word.</p>
          ) : answer?.notJson ? (
            <p className="pane-empty tray-deep" role="alert">
              The {answer.notJson === "left" ? "first" : "second"} text is not valid JSON. Open it in the JSON tool to see where it breaks, or switch “Compare as JSON” off.
            </p>
          ) : equal ? (
            <p className="pane-empty tray-deep">{before === after ? "Both texts are exactly the same." : "The same, apart from what you chose to ignore."}</p>
          ) : (
            <Changes rows={shown} split={view === "split"} />
          )}
        </Pane>
      </Bench>
      <PassTo kind="text" text={after} first={["lines", "json", "markdown"]} />
    </>
  );
}
