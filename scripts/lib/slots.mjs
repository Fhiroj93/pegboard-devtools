// Finds where to drill the two slots a tool hangs by. Used by cut-glyphs.mjs.

/** Largest slot first. The hook is drawn to match, so small tools get thinner hooks. */
const RADII = [0.2, 0.17, 0.145, 0.12, 0.1];
const STEP = 0.05;

/** True when a slot with a rim of metal around it fits at this place. */
function fits(solid, x, y, radius, travel) {
  const rim = radius * 1.55;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const down = Math.sin(angle) > 0 ? travel : 0;
    if (!solid(x + Math.cos(angle) * rim, y + down + Math.sin(angle) * rim)) return false;
  }
  return solid(x, y) && solid(x, y + travel) && solid(x, y + travel / 2);
}

/**
 * Both slots must sit on holes of the board, so the distance between them is a whole number of units.
 * The best pair is high up, spread evenly round the centre of mass (so the tool hangs straight) and not too narrow.
 * `hooks: [[x, y], [x, y]]` in the cut list overrides the search.
 */
export function drillSlots({ id, solid, box, mass, hooks, slot, rows = [0] }) {
  if (hooks) return { hooks, radius: slot ?? 0.17, travel: (slot ?? 0.17) * 2 };
  const width = box.x2 - box.x;
  let best = null;
  for (const radius of slot ? [slot] : RADII) {
    const travel = radius * 2;
    for (let y = box.y + radius; y < box.y + (box.y2 - box.y) * 0.62; y += STEP)
      for (let x = box.x + radius; x < mass.x; x += STEP) {
        if (!fits(solid, x, y, radius, travel)) continue;
        for (const row of rows)
          for (let span = 1; span <= width; span++) {
            if (!fits(solid, x + span, y + row, radius, travel)) continue;
            const offCentre = Math.abs(x + span / 2 - mass.x);
            if (offCentre > span * 0.42) continue;
            const wanted = Math.max(1, width * 0.45);
            const cost = (y - box.y) * 1.1 + offCentre * 1.6 + Math.abs(span - wanted) * 0.45 + Math.abs(row) * 0.2 + (RADII[0] - radius) * 20;
            if (!best || cost < best.cost) best = { cost, hooks: [[x, y], [x + span, y + row]], radius, travel };
          }
      }
  }
  if (!best) throw new Error(`No place for two hooks in "${id}". Change its height a little, or give hooks by hand in cut-list.mjs.`);
  return best;
}

/** A rounded vertical slot. `turn` is the winding direction, opposite to the letter, so that it cuts a hole. */
export function slotContour(x, y, radius, travel, turn) {
  const k = 0.5523 * radius;
  const r = radius;
  const bottom = y + travel;
  const commands = [
    { type: "M", x: x - r, y },
    { type: "C", x1: x - r, y1: y - k, x2: x - k, y2: y - r, x, y: y - r },
    { type: "C", x1: x + k, y1: y - r, x2: x + r, y2: y - k, x: x + r, y },
    { type: "L", x: x + r, y: bottom },
    { type: "C", x1: x + r, y1: bottom + k, x2: x + k, y2: bottom + r, x, y: bottom + r },
    { type: "C", x1: x - k, y1: bottom + r, x2: x - r, y2: bottom + k, x: x - r, y: bottom },
    { type: "Z" },
  ];
  // Drawn clockwise on screen, which has a positive area with y pointing down.
  return turn > 0 ? commands : commands.map((c) => ({ ...c, ...mirror(c, x) }));
}

const mirror = (c, x) => Object.fromEntries(["x", "x1", "x2"].filter((key) => c[key] !== undefined).map((key) => [key, 2 * x - c[key]]));
