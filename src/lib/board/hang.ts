import type { ToolId } from "@/lib/tools/registry";
import { metricsOf } from "./placement";

export interface Hanging {
  scale: number;
  /** Whole holes that the tool takes up, with a little air around it. A tall tool may need more rows than asked. */
  columns: number;
  rows: number;
  /** The hole for the left hook. */
  column: number;
  row: number;
}

const ceil = (value: number) => Math.ceil(value - 1e-6);

/**
 * Hangs a tool on a small piece of board. It is scaled so that it fills the height, but only to sizes
 * where both hooks still meet a hole: the distance between the hooks has to be a whole number.
 */
export function hangIn(id: ToolId, rows: number, maxColumns: number): Hanging {
  const { box, span } = metricsOf(id);
  const [left, top, width, height] = box;
  let best: Hanging | null = null;
  for (let holes = 1; holes <= 12; holes++) {
    const scale = holes / span[0];
    const column = ceil(-left * scale - 0.5 + 0.15);
    const columns = Math.max(column + holes + 1, ceil(column + 0.5 + (left + width) * scale + 0.15));
    const row = Math.max(0, ceil(-top * scale - 0.5));
    const deep = row + 0.5 + (top + height) * scale;
    if (best && (deep > rows - 0.1 || columns > maxColumns)) break;
    best = { scale, columns, rows: ceil(deep + 0.1), column, row };
  }
  return best!;
}
