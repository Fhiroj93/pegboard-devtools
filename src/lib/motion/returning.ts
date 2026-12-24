import type { ToolId } from "@/lib/tools/registry";

interface Return {
  id: ToolId;
  /** Where the letterform was on the tool's page. */
  from: DOMRect;
  at: number;
}

let waiting: Return | null = null;

/**
 * The browser's back button does not run page transitions, so the board plays that part itself: the tool
 * page notes where its letterform was, and the board flies the plate home from there.
 */
export function noteReturn(id: ToolId, from: DOMRect) {
  waiting = { id, from, at: performance.now() };
}

export function takeReturn(): Return | null {
  const back = waiting;
  waiting = null;
  return back && performance.now() - back.at < 1500 ? back : null;
}
