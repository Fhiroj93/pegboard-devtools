"use client";

import type { ReactNode } from "react";
import { CopyButton } from "./buttons";
import "./rows.css";

export interface Row {
  name: string;
  value: string;
  /** A short remark under the value. */
  note?: ReactNode;
  /** Shown instead of the value, for example with some letters marked. */
  shown?: ReactNode;
}

/** The same thing written in several ways. Each line can be copied. */
export function Rows({ rows, label, className = "" }: { rows: readonly Row[]; label: string; className?: string }) {
  return (
    <dl className={`rows tray-deep ${className}`} aria-label={label}>
      {rows.map(({ name, value, note, shown }) => (
        <div key={name} className="row">
          <dt>{name}</dt>
          <dd>
            <span className="row-value">{shown ?? (value || <span className="code-soft">nothing</span>)}</span>
            {note && <span className="row-note">{note}</span>}
          </dd>
          <dd className="row-copy">
            <CopyButton text={value} disabled={!value} label={`Copy ${name}`} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
