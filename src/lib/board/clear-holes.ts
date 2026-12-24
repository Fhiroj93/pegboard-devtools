/**
 * Words that are painted on the board stand on a piece without holes. That piece has to end between two holes,
 * because a hole that is cut in half looks like dirt. CSS cannot do this sum for a box that is as wide as its text.
 */

/** The hole takes up this part of its square, measured from the middle, with its lit rim. */
const HALF_HOLE = 0.19;
/** Air between the letters and the nearest hole, in pixels. */
const BESIDE = 4;
const ABOVE = 2;

/** Moves an edge outwards, far enough that it does not run through a hole. `edge` is measured from the edge of the grid. */
export function pastHole(edge: number, pitch: number, outwards: 1 | -1): number {
  const inside = ((edge % pitch) + pitch) % pitch;
  const start = pitch * (0.5 - HALF_HOLE);
  const end = pitch * (0.5 + HALF_HOLE);
  if (inside <= start || inside >= end) return edge;
  return edge + (outwards > 0 ? end : start) - inside;
}

/** The ink of the words, without the air above and below that belongs to the line height. */
function inkOf(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const words = range.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const air = words.height > box.height ? 0 : Math.min(words.height, 28) * 0.16;
  return { left: words.left, right: words.right, top: Math.max(words.top + air, box.top), bottom: Math.min(words.bottom - air, box.bottom), box };
}

function clear(element: HTMLElement, holes: Element) {
  const style = getComputedStyle(holes);
  const pitch = parseFloat(style.backgroundSize);
  const { left, right, top, bottom, box } = inkOf(element);
  if (!pitch || !box.width) return;
  const board = holes.getBoundingClientRect();
  const x = board.left;
  const y = board.top + (parseFloat(style.backgroundPositionY) || 0);
  const edges = [
    pastHole(top - ABOVE - y, pitch, -1) + y - box.top,
    box.right - x - pastHole(right + BESIDE - x, pitch, 1),
    box.bottom - y - pastHole(bottom + ABOVE - y, pitch, 1),
    pastHole(left - BESIDE - x, pitch, -1) + x - box.left,
  ];
  element.style.setProperty("--clear", edges.map((edge) => `${edge.toFixed(1)}px`).join(" "));
}

/** Clears the board behind these words and keeps doing so when a font arrives or the window changes. */
export function clearHoles(words: readonly HTMLElement[], holes: Element): () => void {
  const watcher = new ResizeObserver(() => words.forEach((element) => clear(element, holes)));
  for (const element of [holes, ...words]) watcher.observe(element);
  return () => watcher.disconnect();
}
