// Cuts the tools out of the typeface.
//
//   pnpm cut
//
// Every tool on the board is a piece of Big Shoulders Black: the letters are pushed together until they
// almost touch (one tool is one piece of plate), scaled to board units and drilled with two slots for the hooks.
// 1 board unit = the distance between two holes of the pegboard. The left hook is always at 0,0, so a tool
// is placed by naming one hole, and everything drawn from these numbers lines up without any adjusting.
//
// Reads scripts/cut-list.mjs, writes src/lib/board/glyph-shapes.ts and src/lib/board/glyph-metrics.ts.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import opentype from "opentype.js";
import { stencils, tools } from "./cut-list.mjs";
import { bounds, contourArea, flatten, insideTest, move, scale, toPathData, wall } from "./lib/outline.mjs";
import { drillSlots, slotContour } from "./lib/slots.mjs";

const here = import.meta.dirname;
const loadFont = (file) => {
  const bytes = readFileSync(path.join(here, "fonts", file));
  return opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};
const black = loadFont("BigShoulders-Black.ttf");
const stencil = loadFont("BigShouldersStencil-ExtraBold.ttf");

/** Side wall and shadow fall to the bottom left, because the lamp hangs at the top right. */
const THICKNESS = [-0.13, 0.17];
/** Space between two letters. The side wall of the next letter fills it, so a word still looks like one piece. */
const GAP = 0.1;
/** Units are written as whole hundredths, which is finer than a pixel at every size we draw. */
const PRECISION = 100;

/** The outline of one letter in font units. The font leaves its contours open, so close them here. */
const letter = (font, char) =>
  font
    .charToGlyph(char)
    .getPath(0, 0, font.unitsPerEm)
    .commands.flatMap((command, i, all) => (i === all.length - 1 || all[i + 1].type === "M" ? [command, { type: "Z" }] : [command]));

/** For each height, how far a shape reaches to one side. Used to push two letters together. */
function profile(contours, side) {
  const reach = new Map();
  for (const points of contours)
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i];
      const [x2, y2] = points[(i + 1) % points.length];
      const steps = Math.max(1, Math.ceil(Math.abs(y2 - y1) / 10));
      for (let s = 0; s <= steps; s++) {
        const row = Math.round((y1 + ((y2 - y1) * s) / steps) / 20);
        const x = x1 + ((x2 - x1) * s) / steps;
        const known = reach.get(row);
        reach.set(row, known === undefined ? x : side === "right" ? Math.max(known, x) : Math.min(known, x));
      }
    }
  return reach;
}

/** Pushes pieces together from left to right until only `gap` is left between their closest points. */
function joinPieces(pieces, gap) {
  let joined = [];
  for (const { commands, x } of pieces) {
    if (!joined.length || x !== undefined) {
      joined = [...joined, ...move(commands, x ?? 0, 0)];
      continue;
    }
    const edge = profile(flatten(joined), "right");
    let distance = Infinity;
    for (const [row, left] of profile(flatten(commands), "left")) if (edge.has(row)) distance = Math.min(distance, left - edge.get(row));
    if (distance === Infinity) distance = bounds(flatten(commands)).x - bounds(flatten(joined)).x2;
    joined = [...joined, ...move(commands, gap - distance, 0)];
  }
  return joined;
}

function cutTool(tool) {
  // `parts` changes the size or place of single letters (for example the star above the dot).
  // Without it every letter is a piece of its own.
  const pieces = (tool.parts ?? [...tool.text].map((text) => ({ text }))).flatMap((part) => {
    const place = (commands) => ({ commands: move(scale(commands, ...[part.scale ?? 1].flat()), 0, part.y ?? 0), x: part.x });
    return part.path ? [place(part.path)] : [...part.text].map((char) => place(letter(black, char)));
  });
  const tall = bounds(pieces.flatMap(({ commands }) => flatten(commands)));
  const size = tool.height / (tall.y2 - tall.y);
  let shape = joinPieces(pieces, (tool.gap ?? GAP) / size);
  const raw = bounds(flatten(shape));
  shape = scale(move(shape, -raw.x, -raw.y), size);

  const solid = insideTest(flatten(shape));
  const box = bounds(flatten(shape));
  const mass = weigh(solid, box);
  const { hooks, radius, travel } = drillSlots({ ...tool, solid, box, mass });
  const [origin, second] = hooks;
  shape = move(shape, -origin[0], -origin[1]);
  const span = [second[0] - origin[0], second[1] - origin[1]];
  // A plate hangs straight only when its weight is between the hooks. The few that would hang crooked
  // (the curve, for example) get an invisible counterweight.
  const balance = Math.max(span[0] * 0.2, Math.min(span[0] * 0.8, mass.x - origin[0]));
  const largest = flatten(shape).toSorted((a, b) => Math.abs(contourArea(b)) - Math.abs(contourArea(a)))[0];
  const outward = Math.sign(contourArea(largest));
  const slots = [[0, 0], span].flatMap(([x, y]) => slotContour(x, y, radius, travel, -outward));
  const face = [...shape, ...slots];
  return {
    face: toPathData(face, PRECISION),
    side: toPathData(wall(flatten(face, 0.008), THICKNESS, outward), PRECISION),
    metrics: {
      box: [box.x - origin[0], box.y - origin[1], box.x2 - box.x, box.y2 - box.y].map(tidy),
      span: span.map(tidy),
      slot: tidy(radius),
      travel: tidy(travel),
      mass: [balance, mass.y - origin[1]].map(tidy),
      gyration: tidy(mass.gyration),
      cells: occupied(solid, box, origin),
    },
  };
}

const tidy = (value) => Math.round(value * 1000) / 1000;

/** Centre of mass and radius of gyration of the plate, by sampling it. The physics uses the real values. */
function weigh(solid, box, step = 0.06) {
  let count = 0;
  let sx = 0;
  let sy = 0;
  let sq = 0;
  for (let y = box.y; y < box.y2; y += step)
    for (let x = box.x; x < box.x2; x += step)
      if (solid(x, y)) {
        count++;
        sx += x;
        sy += y;
        sq += x * x + y * y;
      }
  const x = sx / count;
  const y = sy / count;
  return { x, y, gyration: Math.sqrt(sq / count - x * x - y * y) };
}

/**
 * Which half-unit cells the plate covers, one string of 0 and 1 per row. The board uses this to know
 * whether two tools touch, so small tools may sit in the open corner of a big one.
 */
function occupied(solid, box, origin) {
  const left = Math.floor((box.x - origin[0]) * 2);
  const top = Math.floor((box.y - origin[1]) * 2);
  const right = Math.ceil((box.x2 - origin[0]) * 2);
  const bottom = Math.ceil((box.y2 - origin[1]) * 2);
  const rows = [];
  for (let cy = top; cy < bottom; cy++) {
    let row = "";
    for (let cx = left; cx < right; cx++) {
      let hit = false;
      for (let i = 0; i < 25 && !hit; i++) hit = solid((cx + (0.5 + (i % 5)) / 5) / 2 + origin[0], (cy + (0.5 + Math.floor(i / 5)) / 5) / 2 + origin[1]);
      row += hit ? "1" : "0";
    }
    rows.push(row);
  }
  return { left, top, rows };
}

function cutStencil({ id, text, height }) {
  let x = 0;
  let shape = [];
  for (const char of text) {
    shape.push(...move(letter(stencil, char), x, 0));
    x += stencil.charToGlyph(char).advanceWidth + 40;
  }
  const raw = bounds(flatten(shape));
  shape = scale(move(shape, -raw.x, -raw.y), height / (raw.y2 - raw.y));
  const box = bounds(flatten(shape));
  return { id, path: toPathData(shape, PRECISION), size: [tidy(box.x2), tidy(box.y2)] };
}

const problems = [];
const cut = Object.fromEntries(
  tools.flatMap((tool) => {
    try {
      return [[tool.id, cutTool(tool)]];
    } catch (error) {
      problems.push(error.message);
      return [];
    }
  }),
);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
const words = stencils.map(cutStencil);
const banner = "// Made by scripts/cut-glyphs.mjs from scripts/cut-list.mjs. Run `pnpm cut` instead of editing this file.\n";
const out = (file, text) => writeFileSync(path.join(here, "..", "src", "lib", "board", file), banner + text);

out(
  "glyph-shapes.ts",
  `
/** Path data in hundredths of a board unit. \`face\` is the front of the plate, \`side\` its thickness. */
export const glyphShapes = ${JSON.stringify(Object.fromEntries(Object.entries(cut).map(([id, { face, side }]) => [id, { face, side }])), null, 2)} as const;

/** Group names, painted on the board with a stencil. */
export const stencilShapes = ${JSON.stringify(Object.fromEntries(words.map(({ id, path: d }) => [id, d])), null, 2)} as const;
`,
);
out(
  "glyph-metrics.ts",
  `
export interface GlyphMetrics {
  /** Left, top, width and height around the left hook, in board units. */
  box: [number, number, number, number];
  /** The right hook, seen from the left hook. */
  span: [number, number];
  /** Half the width of a slot, and how far a hook can travel in it. */
  slot: number;
  travel: number;
  /** Centre of mass, seen from the left hook, and radius of gyration. */
  mass: [number, number];
  gyration: number;
  /** Half-unit cells covered by the plate. */
  cells: { left: number; top: number; rows: string[] };
}

export const glyphMetrics = ${JSON.stringify(Object.fromEntries(Object.entries(cut).map(([id, { metrics }]) => [id, metrics])), null, 1)} satisfies Record<string, GlyphMetrics>;

/** Width and height of the stencilled words, in board units. */
export const stencilSizes = ${JSON.stringify(Object.fromEntries(words.map(({ id, size }) => [id, size])))} satisfies Record<string, [number, number]>;
`,
);
console.log(`Cut ${tools.length} tools and ${stencils.length} stencils.`);
