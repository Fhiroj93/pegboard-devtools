"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button } from "@/components/bench/buttons";
import { Choice, Pick, Ruler, TextField } from "@/components/bench/controls";
import { DataTable } from "@/components/bench/data-table";
import { OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useChoice, useField } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { plural } from "@/lib/words";
import { columnKinds, makeData, newColumn, readColumns, writeColumns, type Column, type ColumnKind, type Region } from "./logic";
import "./mock-data.css";

const make = (kinds: readonly ColumnKind[]) => writeColumns(kinds.map((kind) => newColumn(kind)));
const START = make(["id", "name", "email", "city", "price", "date", "bool"]);
const samples: Sample[] = [
  { label: "customers", fields: { columns: START, table: "customers" } },
  { label: "orders", fields: { columns: writeColumns([newColumn("uuid"), newColumn("product"), newColumn("number"), newColumn("price"), newColumn("list"), { ...newColumn("text"), gaps: 40 }, newColumn("time")]), table: "orders" } },
];
const counts = [1, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000];

export default function MockTool() {
  const [stack, setStack] = useField("columns", START);
  const [at, setAt] = useField("rows", "3");
  const [seed, setSeed] = useField("seed", "chai");
  const [region, setRegion] = useChoice<Region>("region", ["indian", "world", "mixed"]);
  const [form, setForm] = useChoice("form", ["json", "csv", "sql"]);
  const [table, setTable] = useField("table", "customers");
  const [view, setView] = useChoice("view", ["table", "text"]);
  const columns = useMemo(() => readColumns(stack), [stack]);
  const rows = counts[Number(at)] ?? 20;
  const { answer, busy } = useWork("mock-data", makeData, { columns: stack, rows, seed, region, form, table }, rows > 1000 ? -1 : undefined);
  const save = (next: readonly Column[]) => setStack(writeColumns(next));
  const change = (index: number, more: Partial<Column>) => save(columns.map((column, i) => (i === index ? { ...column, ...more } : column)));
  const output = answer?.output ?? "";

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice
              label="Names and places"
              value={region}
              onChange={setRegion}
              options={[
                { value: "indian", label: "India" },
                { value: "world", label: "The world" },
                { value: "mixed", label: "Both" },
              ]}
            />
            <TextField label="Seed" value={seed} onChange={setSeed} mono className="w-40" />
            <Button onClick={() => setSeed(String(Math.floor(Math.random() * 1e6)))}>Other rows</Button>
          </>
        }
      >
        <Panes className="mock-panes">
          <section aria-labelledby="columns-title">
            <h2 id="columns-title" className="mb-3 text-[1.75rem] font-extrabold">
              Columns
            </h2>
            <ul className="columns">
              {columns.map(({ kind, name, value, gaps }, i) => {
                const info = columnKinds[kind];
                return (
                  <li key={i}>
                    <input className="tray font-mono" value={name} aria-label={`Name of column ${i + 1}`} onChange={(event) => change(i, { name: event.target.value })} spellCheck={false} />
                    <select className="tray" value={kind} aria-label={`Content of ${name}`} onChange={(event) => change(i, { ...newColumn(event.target.value as ColumnKind), name: name === info.field ? columnKinds[event.target.value as ColumnKind].field : name })}>
                      {(Object.keys(columnKinds) as ColumnKind[]).map((id) => (
                        <option key={id} value={id}>
                          {columnKinds[id].name}
                        </option>
                      ))}
                    </select>
                    <Button aria-label={`Remove ${name}`} onClick={() => save(columns.filter((_, other) => other !== i))}>
                      ×
                    </Button>
                    {"asks" in info && <input className="tray font-mono column-value" value={value} aria-label={`${name}: ${info.asks}`} onChange={(event) => change(i, { value: event.target.value })} spellCheck={false} />}
                    <select className="tray column-gaps" value={gaps} aria-label={`Empty rows in ${name}`} onChange={(event) => change(i, { gaps: Number(event.target.value) })}>
                      {[0, 10, 25, 40, 60].map((share) => (
                        <option key={share} value={share}>
                          {share ? `${share}% empty` : "Never empty"}
                        </option>
                      ))}
                    </select>
                  </li>
                );
              })}
            </ul>
            <Pick label="Add a column" value="" onChange={(kind) => kind && save([...columns, newColumn(kind as ColumnKind, columns.map(({ name }) => name))])} className="mt-4">
              <option value="">Choose what stands in it</option>
              {(Object.keys(columnKinds) as ColumnKind[]).map((id) => (
                <option key={id} value={id}>
                  {columnKinds[id].name}
                </option>
              ))}
            </Pick>
            <div className="mt-4">
              <Ruler label="Rows" value={Number(at)} min={0} max={counts.length - 1} onChange={(next) => setAt(String(next))} show={(value) => counts[value].toLocaleString("en")} />
            </div>
          </section>
          <OutputPane
            title={plural(rows, "row")}
            text={output}
            language={form === "json" ? "json" : form === "sql" ? "sql" : "text"}
            file={`${table || "data"}.${form}`}
            empty={busy ? "Making rows…" : "Add a column to begin."}
            actions={
              <>
                <Choice
                  quiet
                  label="Format"
                  value={form}
                  onChange={setForm}
                  options={[
                    { value: "json", label: "JSON" },
                    { value: "csv", label: "CSV" },
                    { value: "sql", label: "SQL" },
                  ]}
                />
                <Choice
                  quiet
                  label="Show as"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "table", label: "Table" },
                    { value: "text", label: "Text" },
                  ]}
                />
              </>
            }
          >
            {view === "table" && answer ? <DataTable label="The rows as a table" columns={answer.names} rows={answer.preview} /> : undefined}
          </OutputPane>
        </Panes>
        {form === "sql" && <TextField label="Name of the table" mono value={table} onChange={setTable} className="mt-4 max-w-72" />}
        <p className="mt-4 text-soft">Nobody here is real. The e-mail addresses end in example.com, which is reserved for tests, so no mail ever arrives anywhere. The same seed always gives the same rows.</p>
      </Bench>
      <PassTo kind={form} text={output} first={form === "json" ? ["json", "json-to-types", "json-csv"] : form === "csv" ? ["json-csv"] : ["sql"]} />
    </>
  );
}
