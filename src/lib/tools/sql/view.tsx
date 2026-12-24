"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice, Pick, TextField } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField } from "@/components/bench/tool-context";
import { useWork } from "@/lib/worker/use-work";
import { plural } from "@/lib/words";
import { dialects, formatSql, type Dialect } from "./logic";

const samples: Sample[] = [
  {
    label: "a report",
    fields: {
      dialect: "postgresql",
      values: "",
      input:
        "select c.name, count(o.id) as orders, sum(o.total) as spent from customers c left join orders o on o.customer_id = c.id and o.placed_at >= now() - interval '90 days' where c.city in ('Hyderabad','Pune') and c.deleted_at is null group by c.name having sum(o.total) > 5000 order by spent desc limit 20;",
    },
  },
  { label: "a line from a log", fields: { dialect: "sql", values: "42, 'open', 2026-01-31", input: "select id, title from tickets where owner_id = ? and status = ? and due_on <= ? order by due_on" } },
  { label: "one with mistakes", fields: { dialect: "sql", values: "", input: "select id, name, from customers\nwhere deleted_at = null;\n\ndelete from sessions;" } },
];

export default function SqlTool() {
  const [text] = useField("input");
  const [dialect, setDialect] = useChoice<Dialect>("dialect", Object.keys(dialects) as Dialect[]);
  const [keywords, setKeywords] = useChoice("keywords", ["upper", "lower", "preserve"]);
  const [layout, setLayout] = useChoice("layout", ["2", "4", "line"]);
  const [values, setValues] = useField("values");
  const { answer, busy } = useWork("sql", formatSql, { text, dialect, keywords, indent: layout === "line" ? null : Number(layout), values }, 60_000);
  const { output = "", trouble, remarks = [], holes = 0, open = 0 } = answer ?? {};

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Pick label="Database" value={dialect} onChange={(next) => setDialect(next as Dialect)}>
              {Object.entries(dialects).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Pick>
            <Choice
              label="Keywords"
              value={keywords}
              onChange={setKeywords}
              options={[
                { value: "upper", label: "SELECT" },
                { value: "lower", label: "select" },
                { value: "preserve", label: "As written" },
              ]}
            />
            <Choice
              label="Indent with"
              value={layout}
              onChange={setLayout}
              options={[
                { value: "2", label: "2 spaces" },
                { value: "4", label: "4 spaces" },
                { value: "line", label: "Nothing, one line" },
              ]}
            />
          </>
        }
      >
        <Panes>
          <InputPane title="Your query" trouble={trouble} accept=".sql,.txt" placeholder="Paste SQL here, one query or many." />
          <OutputPane title="Result" text={output} language="sql" file="query.sql" trouble={trouble} input={text} empty={busy ? "Formatting…" : "The formatted query appears here."} />
        </Panes>
        {holes > 0 && (
          <div className="under">
            <TextField label={`Values for the ${plural(holes, "placeholder")}`} mono value={values} onChange={setValues} placeholder="42, 'open', 2026-01-31" hint="In the same order, with commas between them. For names write id=42, status=open." />
            <p className="under-status" role="status">
              {open ? `${plural(open, "place")} still open.` : "Every place has its value. Use this to try a query by hand, never to build queries in code."}
            </p>
          </div>
        )}
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind="sql" text={output} />
    </>
  );
}
