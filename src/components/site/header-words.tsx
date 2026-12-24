"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { clearHoles } from "@/lib/board/clear-holes";

/** The words of the header are painted on the board of whichever page is below it. */
export function HeaderWords({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useLayoutEffect(() => {
    // A page that you left stays in the document for a while, hidden.
    const holes = [...document.querySelectorAll(".holes")].find((board) => board.checkVisibility());
    if (holes) return clearHoles([...root.current!.querySelectorAll<HTMLElement>("[data-clear]")], holes);
  }, [path]);
  return (
    <div className="site-header-words" ref={root}>
      {children}
    </div>
  );
}
