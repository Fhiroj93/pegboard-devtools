"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Rattle } from "@/lib/motion/rattle";
import type { ToolId } from "@/lib/tools/registry";

/** Lets the plates inside an element rattle. `greet` gets a knock when it appears, `changes` says when to look again. */
export function useRattle(root: RefObject<HTMLElement | null>, { greet, changes = "" }: { greet?: ToolId; changes?: string } = {}) {
  const rattle = useRef<Rattle>(null);
  useEffect(() => {
    const made = new Rattle(root.current!);
    rattle.current = made;
    const timer = greet ? setTimeout(() => made.shake(greet, 1.5), 420) : undefined;
    return () => {
      clearTimeout(timer);
      made.destroy();
    };
  }, [root, greet]);
  useEffect(() => rattle.current?.collect(), [changes]);
}
