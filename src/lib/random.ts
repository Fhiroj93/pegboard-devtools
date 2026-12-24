/** Whole numbers from 0 to below `limit`, every one with exactly the same chance. */
export function randomBelow(limit: number): number {
  // Numbers from the last, incomplete round are thrown away. A plain % would prefer small results.
  const top = Math.floor(0x1_0000_0000 / limit) * limit;
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0] >= top);
  return box[0] % limit;
}

export const pickOne = <T,>(list: ArrayLike<T>): T => list[randomBelow(list.length)];

/** Mixes a list in place (Fisher and Yates). */
export function shuffle<T>(list: T[], below: (limit: number) => number = randomBelow): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const other = below(i + 1);
    [list[i], list[other]] = [list[other], list[i]];
  }
  return list;
}

/** Chance that repeats: the same seed always gives the same numbers. For test data, never for secrets. */
export function seeded(seed: number): (limit: number) => number {
  let state = seed >>> 0;
  return (limit) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296) * limit);
  };
}
