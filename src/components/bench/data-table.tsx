"use client";

import { useRef } from "react";
import { useLineWindow } from "./use-line-window";
import "./data-table.css";

/** Height of one row in pixels. The same number is in data-table.css. */
const ROW = 34;
/** Longer cells are cut in the table. The result itself is never cut. */
const LONGEST = 200;

interface DataTableProps {
  label: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
  /** Rows that need a look, by their index. */
  marked?: ReadonlySet<number>;
}

const widthOf = (column: number, name: string, rows: DataTableProps["rows"]) => {
  let most = name.length;
  for (const row of rows.slice(0, 60)) most = Math.max(most, Math.min(38, row[column]?.length ?? 0));
  return Math.max(5, most) + 3;
};

/** A table for any number of rows. Only the ones on screen are drawn. */
export function DataTable({ label, columns, rows, marked }: DataTableProps) {
  const box = useRef<HTMLDivElement>(null);
  const { first, last } = useLineWindow(box, rows.length, ROW);
  const widths = columns.map((name, i) => `${widthOf(i, name, rows)}ch`).join(" ");
  return (
    <div className="data tray-deep" ref={box} tabIndex={0} role="region" aria-label={label}>
      <div role="table" aria-rowcount={rows.length + 1} className="data-all" style={{ "--columns": `${String(rows.length).length + 3}ch ${widths}`, height: (rows.length + 1) * ROW } as React.CSSProperties}>
        <div role="row" className="data-row data-head">
          <span role="columnheader" aria-label="Row" />
          {columns.map((name, i) => (
            <span role="columnheader" key={i}>
              {name}
            </span>
          ))}
        </div>
        <div style={{ transform: `translateY(${first * ROW}px)` }}>
          {rows.slice(first, last).map((row, i) => (
            <div role="row" aria-rowindex={first + i + 2} key={first + i} className="data-row" data-marked={marked?.has(first + i) || undefined}>
              <span role="rowheader">{first + i + 1}</span>
              {columns.map((_, column) => (
                <span role="cell" key={column}>
                  {row[column]?.slice(0, LONGEST) ?? ""}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
