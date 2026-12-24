"use client";

import { useEffect, useRef, ViewTransition, type CSSProperties } from "react";
import { HungPlate } from "@/components/board/hung-plate";
import { useClearHoles } from "@/components/board/use-clear-holes";
import { useRattle } from "@/components/board/use-rattle";
import { hangIn } from "@/lib/board/hang";
import { noteReturn } from "@/lib/motion/returning";
import { useStore } from "@/lib/store/store";
import { noteVisit, togglePin, visits } from "@/lib/store/visits";
import { tools, type ToolId } from "@/lib/tools/registry";
import "./tool-page.css";

const ROWS = 4;
const MOST_COLUMNS = 9;

/** Top of a tool page: a strip of the same board, with the letterform on its hooks. */
export function ToolHead({ id }: { id: ToolId }) {
  const root = useRef<HTMLDivElement>(null);
  const { name, line } = tools[id];
  const { rows, columns } = hangIn(id, ROWS, MOST_COLUMNS);
  const longest = Math.max(...name.split(" ").map((word) => word.length));
  const pinned = useStore(visits).pinned.includes(id);
  useRattle(root, { greet: id });
  useClearHoles(root);

  useEffect(() => {
    noteVisit(id);
    // The back button runs no page transition, so the board needs to know where the plate was.
    const leave = () => {
      const plate = root.current?.querySelector("[data-plate]");
      if (plate) noteReturn(id, plate.getBoundingClientRect());
    };
    window.addEventListener("popstate", leave);
    return () => window.removeEventListener("popstate", leave);
  }, [id]);

  return (
    <div className="board tool-head">
      <div className="board-inner" ref={root}>
        <div className="holes" />
        <div className="tool-head-row" style={{ "--deep": Math.max(ROWS, rows), "--across": columns, "--longest": longest } as CSSProperties}>
          <HungPlate
            id={id}
            rows={ROWS}
            maxColumns={MOST_COLUMNS}
            around={(plate) => (
              <ViewTransition name={`tool-${id}`} share="fly" default="none">
                {plate}
              </ViewTransition>
            )}
          />
          <h1 data-clear="">{name}</h1>
          <p data-clear="">{line}</p>
          <button type="button" className="pin" data-clear="" aria-pressed={pinned} onClick={() => togglePin(id)}>
            <svg viewBox="0 0 20 24" aria-hidden focusable="false">
              <path d="M5 1h10v3l-2 1v6l4 4v2h-6v6l-1 1-1-1v-6H3v-2l4-4V5L5 4z" />
            </svg>
            {pinned ? "Pinned" : "Pin"}
          </button>
        </div>
      </div>
    </div>
  );
}
