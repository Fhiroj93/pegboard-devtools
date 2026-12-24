/** One step from the old list to the new one. Same: take one from both sides. */
export type Edit = "same" | "removed" | "added";

/** Above this many differences in one block the exact answer takes too long, and nobody would read it. */
const MOST_EDITS = 1500;

/** The shortest way from a to b (Myers, 1986). Null when it is longer than allowed. */
function shortest(a: readonly number[], b: readonly number[]): Edit[] | null {
  const [n, m] = [a.length, b.length];
  const limit = Math.min(MOST_EDITS, n + m);
  const ends = new Int32Array(2 * limit + 3);
  const middle = limit + 1;
  const history: Int32Array[] = [];
  for (let d = 0; d <= limit; d++) {
    history.push(ends.slice(middle - d - 1, middle + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && ends[middle + k - 1] < ends[middle + k + 1]) ? ends[middle + k + 1] : ends[middle + k - 1] + 1;
      while (x < n && x - k < m && a[x] === b[x - k]) x++;
      ends[middle + k] = x;
      if (x >= n && x - k >= m) return walkBack(history, n, m);
    }
  }
  return null;
}

function walkBack(history: readonly Int32Array[], n: number, m: number): Edit[] {
  const edits: Edit[] = [];
  let x = n;
  let y = m;
  for (let d = history.length - 1; d >= 0; d--) {
    const ends = history[d];
    const at = (k: number) => ends[k + d + 1];
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const before = down ? k + 1 : k - 1;
    const fromX = d === 0 ? 0 : at(before);
    const fromY = fromX - before;
    while (x > fromX && y > (d === 0 ? 0 : fromY) && x > 0 && y > 0) {
      edits.push("same");
      x--;
      y--;
    }
    if (d === 0) break;
    edits.push(down ? "added" : "removed");
    x = fromX;
    y = fromY;
  }
  return edits.reverse();
}

const repeat = (edit: Edit, count: number) => Array.from<Edit>({ length: count }).fill(edit);

/** Lines that are there exactly once on both sides, in the longest order both sides agree on (patience diff). */
function anchors(a: readonly number[], b: readonly number[]): [number, number][] {
  const count = new Map<number, [number, number, number]>();
  a.forEach((id, i) => count.set(id, count.has(id) ? [2, i, -1] : [1, i, -1]));
  b.forEach((id, i) => {
    const seen = count.get(id);
    if (seen) seen[2] = seen[2] === -1 ? i : -2;
  });
  const pairs = [...count.values()].filter(([times, , other]) => times === 1 && other >= 0).map(([, x, y]) => [x, y] as [number, number]);
  const piles: number[] = [];
  const previous: number[] = [];
  pairs.forEach(([, y], i) => {
    let low = 0;
    let high = piles.length;
    while (low < high) {
      const half = (low + high) >> 1;
      if (pairs[piles[half]][1] < y) low = half + 1;
      else high = half;
    }
    previous[i] = low ? piles[low - 1] : -1;
    piles[low] = i;
  });
  const chain: [number, number][] = [];
  for (let i = piles.length ? piles[piles.length - 1] : -1; i >= 0; i = previous[i]) chain.push(pairs[i]);
  return chain.reverse();
}

function solve(a: readonly number[], b: readonly number[], deep: number): Edit[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const left = a.slice(start, a.length - end);
  const right = b.slice(start, b.length - end);
  const wrap = (inside: Edit[]) => [...repeat("same", start), ...inside, ...repeat("same", end)];
  if (!left.length || !right.length) return wrap([...repeat("removed", left.length), ...repeat("added", right.length)]);
  const exact = left.length + right.length < 6000 || deep > 12 ? shortest(left, right) : null;
  if (exact) return wrap(exact);
  const fixed = deep > 12 ? [] : anchors(left, right);
  if (!fixed.length) return wrap([...repeat("removed", left.length), ...repeat("added", right.length)]);
  const inside: Edit[] = [];
  let [x, y] = [0, 0];
  for (const [nextX, nextY] of [...fixed, [left.length, right.length] as const]) {
    for (const edit of solve(left.slice(x, nextX), right.slice(y, nextY), deep + 1)) inside.push(edit);
    if (nextX < left.length || nextY < right.length) inside.push("same");
    [x, y] = [nextX + 1, nextY + 1];
  }
  return wrap(inside);
}

/** Compares two lists of texts. `key` says when two of them count as the same. */
export function diff(a: readonly string[], b: readonly string[], key: (item: string) => string = (item) => item): Edit[] {
  const ids = new Map<string, number>();
  const number = (item: string) => {
    const name = key(item);
    const known = ids.get(name);
    if (known !== undefined) return known;
    ids.set(name, ids.size);
    return ids.size - 1;
  };
  return solve(a.map(number), b.map(number), 0);
}
