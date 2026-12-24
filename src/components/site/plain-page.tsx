"use client";

import { useRef, type ReactNode } from "react";
import { useClearHoles } from "@/components/board/use-clear-holes";
import "@/components/bench/bench.css";
import "./plain-page.css";

interface PlainPageProps {
  title: string;
  line: string;
  /** Painted large on the board, like the outline of a missing tool. */
  outline?: string;
  children: ReactNode;
}

/** A page that is not a tool: words on the board, and a bench below. */
export function PlainPage({ title, line, outline, children }: PlainPageProps) {
  const root = useRef<HTMLDivElement>(null);
  useClearHoles(root);
  return (
    <main id="main" className="plain">
      <div className="board plain-head">
        <div className="board-inner" ref={root}>
          <div className="holes" />
          <div className="plain-words">
            {outline && (
              <p className="plain-outline" aria-hidden>
                {outline}
              </p>
            )}
            <h1 data-clear="">{title}</h1>
            <p className="plain-line" data-clear="">
              {line}
            </p>
          </div>
        </div>
      </div>
      <div className="bench plain-body">{children}</div>
    </main>
  );
}
