"use client";

import Link from "next/link";
import { useRef, ViewTransition } from "react";
import { HungPlate } from "@/components/board/hung-plate";
import { useClearHoles } from "@/components/board/use-clear-holes";
import { useRattle } from "@/components/board/use-rattle";
import type { Kind } from "@/lib/detect/kinds";
import { handOver } from "@/lib/store/bench";
import { tools, toolsFor, type ToolId } from "@/lib/tools/registry";
import { useToolId } from "./tool-context";
import "./tool-page.css";

interface PassToProps {
  kind: Kind;
  text: string;
  file?: File | null;
  /** Tools that come first because they are the usual next step. */
  first?: readonly ToolId[];
}

const MOST = 7;

/** A piece of pegboard with the tools that can go on with this result. They take it along when they are opened. */
export function PassTo({ kind, text, file = null, first = [] }: PassToProps) {
  const id = useToolId();
  const root = useRef<HTMLDivElement>(null);
  const next = [...new Set([...first, ...toolsFor(kind)])].filter((other) => other !== id).slice(0, MOST);
  useRattle(root, { changes: next.join() });
  const ready = Boolean(text || file);
  useClearHoles(root, `${next.join()} ${ready}`);
  return (
    <section className="board pass" aria-labelledby="pass-title">
      <div className="board-inner" ref={root}>
        <div className="holes" />
        <h2 id="pass-title" data-clear="">{ready ? "Pass the result to" : "Other tools for this"}</h2>
        <ul>
          {next.map((other) => (
            <li key={other}>
              <Link href={`/${other}`} prefetch={false} className="pass-link" onClick={() => ready && handOver(other, { text, file })} draggable={false}>
                <HungPlate
                  id={other}
                  rows={3}
                  maxColumns={6}
                  tight
                  around={(plate) => (
                    <ViewTransition name={`tool-${other}`} share="fly" default="none">
                      {plate}
                    </ViewTransition>
                  )}
                />
                <span className="pass-name" data-clear="">
                  {tools[other].name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
