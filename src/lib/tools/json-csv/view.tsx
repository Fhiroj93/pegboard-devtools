"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { DownloadButton } from "@/components/bench/buttons";
import { CodeView } from "@/components/bench/code-view";
import { Choice, Peg, Pick } from "@/components/bench/controls";
import { DataTable } from "@/components/bench/data-table";
import { DirectionChoice, useDirection } from "@/components/bench/direction";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { plural } from "@/lib/words";
import { convertCsv, guessCsvSide, type EmptyStyle, type ListStyle } from "./logic";

const names = { json: "JSON", csv: "CSV" } as const;
const signs = { "": "Find out", ",": "Comma", ";": "Semicolon", "\t": "Tab", "|": "Pipe |" } as const;

const samples: Sample[] = [
  { label: "a table", fields: { from: "csv", input: 'id,name,address.city,address.pin,balance,active\n1,Asha Verma,Pune,411001,1250.50,true\n2,"Rao, Meera",Hyderabad,500001,0,true\n3,"Ravi ""RK"" Kumar",Kochi,682001,-75.25,false\n4,Zoya Khan,"Panaji, Goa",403001,310,true' } },
  { label: "orders as JSON", fields: { from: "json", lists: "rows", input: '{"page":1,"orders":[{"id":1041,"customer":{"name":"Asha Verma","city":"Pune"},"tags":["gift","fast"],"items":[{"sku":"PEN-01","qty":5},{"sku":"BAG-07","qty":1}]},{"id":1042,"customer":{"name":"Rao, Meera","city":"Hyderabad"},"tags":[],"items":[{"sku":"NTE-12","qty":3}]}]}' } },
  { label: "one with gaps", fields: { from: "csv", input: "city;people;metro\nPune;3124458;true\nKochi;677381\nPanaji;114405;false;north" } },
];

export default function CsvTool() {
  const [text] = useField("input");
  const [delimiter, setDelimiter] = useField("delimiter");
  const [header, setHeader] = useFlag("header", true);
  const [types, setTypes] = useFlag("types", true);
  const [empty, setEmpty] = useChoice<EmptyStyle>("empty", ["text", "null", "skip"]);
  const [lists, setLists] = useChoice<ListStyle>("lists", ["join", "columns", "rows"]);
  const [view, setView] = useChoice("view", ["text", "table"]);
  const { from, to } = useDirection(["json", "csv"], guessCsvSide);
  const { answer, busy } = useWork("json-csv", convertCsv, { text, from, delimiter, header, types, empty, lists });
  const { output = "", columns = [], rows = [], odd, trouble, remarks = [], delimiter: used = "," } = answer ?? {};
  const marked = useMemo(() => new Set(odd), [odd]);

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <DirectionChoice names={names} from={from} result={output} />
            <Pick label="Between the cells" value={delimiter} onChange={setDelimiter}>
              {Object.entries(signs).map(([sign, name]) => (
                <option key={name} value={sign}>
                  {sign === "" && to === "json" && text ? `Found: ${signs[used as keyof typeof signs]}` : sign === "" && to === "csv" ? "Comma, as usual" : name}
                </option>
              ))}
            </Pick>
            {to === "json" ? (
              <Pick label="Empty cells become" value={empty} onChange={(next) => setEmpty(next as EmptyStyle)}>
                <option value="text">empty text</option>
                <option value="null">null</option>
                <option value="skip">nothing at all</option>
              </Pick>
            ) : (
              <Pick label="Lists inside a row" value={lists} onChange={(next) => setLists(next as ListStyle)}>
                <option value="join">stay in one cell</option>
                <option value="columns">get their own columns</option>
                <option value="rows">get one row per item</option>
              </Pick>
            )}
            <Peg label="First row has the names" checked={header} onChange={setHeader} />
            {to === "json" && <Peg label="Find numbers and true or false" checked={types} onChange={setTypes} />}
          </>
        }
      >
        <Panes>
          <InputPane title={names[from]} trouble={trouble} accept=".json,.csv,.tsv,.txt" placeholder="Paste a table or JSON here. Copying cells from Excel or Sheets works too." />
          <OutputPane
            title={names[to]}
            text={output}
            file={`data.${to}`}
            type={to === "json" ? "application/json" : "text/csv"}
            trouble={trouble}
            input={text}
            empty={busy ? "Converting…" : `The ${names[to]} appears here.`}
            actions={
              <>
                <Choice
                  quiet
                  label="Show as"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "text", label: "Text" },
                    { value: "table", label: "Table" },
                  ]}
                />
                {to === "csv" && (
                  // Excel only reads letters such as ü and ₹ correctly when the file starts with this mark.
                  <DownloadButton name="data.csv" content={() => `\ufeff${output.replaceAll("\n", "\r\n")}`} type="text/csv" disabled={!output}>
                    For Excel
                  </DownloadButton>
                )}
              </>
            }
          >
            {view === "table" ? <DataTable label="The rows as a table" columns={columns} rows={rows} marked={marked} /> : <CodeView text={output} language={to === "json" ? "json" : "text"} label={names[to]} />}
          </OutputPane>
        </Panes>
        <p className="mt-2" role="status">
          {output && `${plural(rows.length, "row")}, ${plural(columns.length, "column")}.`}
        </p>
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind={to} text={output} />
    </>
  );
}
