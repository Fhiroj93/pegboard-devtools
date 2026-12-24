"use client";

import { useLayoutEffect, type RefObject } from "react";
import { clearHoles } from "@/lib/board/clear-holes";

/** Takes the holes away behind everything inside `root` that has `data-clear`. `changes` says when to look again. */
export function useClearHoles(root: RefObject<HTMLElement | null>, changes = "") {
  useLayoutEffect(() => {
    const words = root.current!.querySelectorAll<HTMLElement>("[data-clear]");
    return clearHoles([...words], root.current!.querySelector(".holes")!);
  }, [root, changes]);
}
