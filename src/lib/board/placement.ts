import { toolIds, tools, type ToolId } from "@/lib/tools/registry";
import { glyphMetrics, type GlyphMetrics } from "./glyph-metrics";
import type { BoardLayout, Spot } from "./layouts";

/** Where every tool hangs. */
export type Arrangement = Readonly<Record<ToolId, Spot>>;

/** Rough width of one letter of a label, in board units. Only used to keep labels from overlapping. */
const LETTER = 0.27;
/** From the lowest point of the letters to the middle of the name: half a line, the plate's thickness, and air. */
const CLEARANCE = 0.58;

export const metricsOf = (id: ToolId): GlyphMetrics => glyphMetrics[id] as GlyphMetrics;

/** Holes sit in the middle of their square, so hole 0 is half a unit from the edge. */
export const toUnits = ([column, row]: Spot) => [column + 0.5, row + 0.5] as const;

/**
 * Where the name is painted: under the plate, in the gap between two rows of holes so that no hole cuts
 * through the letters. Seen from the left hook, y is the middle of the line.
 */
export function labelOffset(id: ToolId, columns?: number, column = 0): { x: number; y: number; end: boolean } {
  const [left, top, width, height] = metricsOf(id).box;
  const y = Math.ceil(0.5 + top + height + CLEARANCE) - 0.5;
  // Near the right edge a long name would run off the board, so it is set from its end instead.
  const runsOff = columns !== undefined && column + 0.5 + left + tools[id].name.length * LETTER > columns - 0.4;
  return runsOff ? { x: left + width, y, end: true } : { x: left, y, end: false };
}

/** Half-unit cells used by a plate and its name, as numbers that can be compared quickly. */
function cellsAt(id: ToolId, [column, row]: Spot, columns: number): Set<number> {
  const { cells } = metricsOf(id);
  const used = new Set<number>();
  const left = column * 2 + 1 + cells.left;
  const top = row * 2 + 1 + cells.top;
  cells.rows.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) if (line[x] === "1") used.add((top + y) * 1000 + left + x);
  });
  const label = labelOffset(id, columns, column);
  const width = tools[id].name.length * LETTER;
  const start = column + 0.5 + label.x - (label.end ? width : 0);
  for (let x = Math.floor(start * 2); x < (start + width) * 2; x++) for (const y of [-1, 0]) used.add(Math.round((row + 0.5 + label.y) * 2 + y) * 1000 + x);
  return used;
}

function insideBoard(id: ToolId, [column, row]: Spot, { columns, rows }: BoardLayout) {
  const [left, top, width] = metricsOf(id).box;
  const x = column + 0.5 + left;
  return x >= 0.3 && x + width <= columns - 0.3 && row + 0.5 + top >= 0.3 && row + 0.5 + labelOffset(id).y <= rows - 0.5;
}

/** Says whether a tool can hang at a spot without touching another tool or its name. */
export function isFree(layout: BoardLayout, arrangement: Partial<Arrangement>, id: ToolId, spot: Spot) {
  if (!insideBoard(id, spot, layout)) return false;
  const wanted = cellsAt(id, spot, layout.columns);
  for (const other of toolIds) {
    const taken = arrangement[other];
    if (other === id || !taken) continue;
    // Far away tools cannot touch. This keeps dragging smooth.
    if (Math.abs(taken[1] - spot[1]) > 16 || Math.abs(taken[0] - spot[0]) > 18) continue;
    for (const cell of cellsAt(other, taken, layout.columns)) if (wanted.has(cell)) return false;
  }
  return true;
}

/** The free spot closest to where the visitor lets go, or null when there is none nearby. */
export function nearestFree(layout: BoardLayout, arrangement: Partial<Arrangement>, id: ToolId, wanted: Spot, reach = 5): Spot | null {
  const spots: [number, Spot][] = [];
  for (let dx = -reach; dx <= reach; dx++)
    for (let dy = -reach; dy <= reach; dy++) {
      const distance = Math.hypot(dx, dy);
      if (distance <= reach) spots.push([distance, [wanted[0] + dx, wanted[1] + dy]]);
    }
  spots.sort((a, b) => a[0] - b[0]);
  return spots.find(([, spot]) => isFree(layout, arrangement, id, spot))?.[1] ?? null;
}

/**
 * Turns a layout into a full arrangement: first the visitor's own changes, then our composition, then the
 * first free spot for any tool that nobody has placed yet (a new tool in a pull request, for example).
 */
export function arrange(layout: BoardLayout, own: Partial<Record<ToolId, Spot>> = {}): Arrangement {
  const placed: Partial<Record<ToolId, Spot>> = { ...layout.tools };
  for (const id of toolIds) {
    const spot = own[id];
    if (spot && isFree(layout, placed, id, spot)) placed[id] = spot;
  }
  for (const id of toolIds) placed[id] ??= firstFree(layout, placed, id);
  return placed as Arrangement;
}

function firstFree(layout: BoardLayout, placed: Partial<Arrangement>, id: ToolId): Spot {
  for (let row = 0; row < layout.rows; row++) for (let column = 0; column < layout.columns; column++) if (isFree(layout, placed, id, [column, row])) return [column, row];
  // The board is full. Hang it in the last row; the visitor can still move it.
  return [2, layout.rows - 3];
}
