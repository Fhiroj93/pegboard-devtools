// Small helpers for outlines made of M, L, Q, C and Z commands. Used by cut-glyphs.mjs.

const mapPoints = (commands, change) =>
  commands.map((command) => {
    const next = { type: command.type };
    for (const [x, y] of [["x1", "y1"], ["x2", "y2"], ["x", "y"]])
      if (command[x] !== undefined) [next[x], next[y]] = change(command[x], command[y]);
    return next;
  });

export const move = (commands, dx, dy) => mapPoints(commands, (x, y) => [x + dx, y + dy]);
export const scale = (commands, sx, sy = sx) => mapPoints(commands, (x, y) => [x * sx, y * sy]);

/** Turns curves into short lines. `tolerance` is the largest allowed distance from the real curve. */
export function flatten(commands, tolerance = null) {
  const contours = [];
  let points = [];
  const last = () => points[points.length - 1];
  const curve = (at, size) => {
    const steps = tolerance ? Math.max(2, Math.min(24, Math.ceil(Math.sqrt(size / (8 * tolerance)) * 1.5))) : 10;
    for (let i = 1; i <= steps; i++) points.push(at(i / steps));
  };
  for (const c of commands) {
    if (c.type === "M") points = [[c.x, c.y]];
    else if (c.type === "L") points.push([c.x, c.y]);
    else if (c.type === "Q") {
      const [x0, y0] = last();
      curve((t) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * c.x1 + t * t * c.x, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * c.y1 + t * t * c.y], Math.hypot(x0 - 2 * c.x1 + c.x, y0 - 2 * c.y1 + c.y) * 2);
    } else if (c.type === "C") {
      const [x0, y0] = last();
      const mix = (t, a, b, d, e) => (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * d + t ** 3 * e;
      curve((t) => [mix(t, x0, c.x1, c.x2, c.x), mix(t, y0, c.y1, c.y2, c.y)], Math.hypot(c.x - x0, c.y - y0));
    } else if (c.type === "Z") {
      const [first] = points;
      const end = last();
      if (points.length > 1 && Math.abs(first[0] - end[0]) < 1e-9 && Math.abs(first[1] - end[1]) < 1e-9) points.pop();
      contours.push(points);
      points = [];
    }
  }
  return contours;
}

export function bounds(contours) {
  const xs = contours.flatMap((points) => points.map(([x]) => x));
  const ys = contours.flatMap((points) => points.map(([, y]) => y));
  return { x: Math.min(...xs), y: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

export const contourArea = (points) => points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0) / 2;

/**
 * Returns a function that says whether a point lies inside the shape (same rule as SVG's nonzero fill).
 * The shape is drawn once into a fine grid, because the search for slots asks this millions of times.
 */
export function insideTest(contours, step = 0.02) {
  const box = bounds(contours);
  const columns = Math.ceil((box.x2 - box.x) / step) + 1;
  const rows = Math.ceil((box.y2 - box.y) / step) + 1;
  const grid = new Uint8Array(columns * rows);
  const edges = contours.flatMap((points) => points.map((point, i) => [...point, ...points[(i + 1) % points.length]]));
  for (let row = 0; row < rows; row++) {
    const y = box.y + (row + 0.5) * step;
    const crossings = [];
    for (const [x1, y1, x2, y2] of edges) if (y1 <= y !== y2 <= y) crossings.push([x1 + ((y - y1) / (y2 - y1)) * (x2 - x1), y2 > y1 ? 1 : -1]);
    crossings.sort((a, b) => a[0] - b[0]);
    let winding = 0;
    crossings.forEach(([x, turn], i) => {
      winding += turn;
      const next = crossings[i + 1]?.[0];
      if (winding === 0 || next === undefined) return;
      const from = Math.max(0, Math.ceil((x - box.x) / step - 0.5));
      const to = Math.min(columns - 1, Math.floor((next - box.x) / step - 0.5));
      grid.fill(1, row * columns + from, row * columns + to + 1);
    });
  }
  return (x, y) => {
    const column = Math.floor((x - box.x) / step);
    const row = Math.floor((y - box.y) / step);
    return column >= 0 && row >= 0 && column < columns && row < rows && grid[row * columns + column] === 1;
  };
}

/**
 * The visible thickness of a plate: every edge that faces the push direction is swept along it.
 * `outward` is the sign of an outer contour's area, which tells on which side of an edge the metal is.
 */
export function wall(contours, [dx, dy], outward) {
  const commands = [];
  for (const points of contours) {
    const count = points.length;
    const faces = points.map(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % count];
      return ((ny - y) * dx - (nx - x) * dy) * outward > 1e-9;
    });
    const start = faces.findIndex((face, i) => face && !faces[(i + count - 1) % count]);
    if (start < 0) continue;
    for (let i = 0; i < count; i++) {
      const at = (start + i) % count;
      if (!faces[at] || faces[(at + count - 1) % count]) continue;
      const run = [points[at]];
      for (let n = at; faces[n % count] && run.length <= count; n++) run.push(points[(n + 1) % count]);
      const loop = [...run, ...run.toReversed().map(([x, y]) => [x + dx, y + dy])];
      const ordered = contourArea(loop) * outward > 0 ? loop : loop.toReversed();
      ordered.forEach(([x, y], n) => commands.push({ type: n ? "L" : "M", x, y }));
      commands.push({ type: "Z" });
    }
  }
  return commands;
}

/** Writes commands as compact SVG path data with relative whole numbers. */
export function toPathData(commands, precision) {
  let out = "";
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const round = (value) => Math.round(value * precision);
  const join = (letter, numbers) => {
    out += letter + numbers.map((n, i) => (i && n >= 0 ? ` ${n}` : `${n}`)).join("");
  };
  commands.forEach((c, index) => {
    if (c.type === "Z") {
      out += "z";
      [cx, cy] = [sx, sy];
      return;
    }
    const x = round(c.x);
    const y = round(c.y);
    if (c.type === "M") {
      join(index ? "m" : "M", [x - cx, y - cy]);
      [sx, sy] = [x, y];
    } else if (c.type === "L") {
      if (x === cx && y === cy) return;
      if (y === cy) join("h", [x - cx]);
      else if (x === cx) join("v", [y - cy]);
      else join("l", [x - cx, y - cy]);
    } else if (c.type === "Q") join("q", [round(c.x1) - cx, round(c.y1) - cy, x - cx, y - cy]);
    else if (c.type === "C") join("c", [round(c.x1) - cx, round(c.y1) - cy, round(c.x2) - cx, round(c.y2) - cy, x - cx, y - cy]);
    [cx, cy] = [x, y];
  });
  return out;
}
