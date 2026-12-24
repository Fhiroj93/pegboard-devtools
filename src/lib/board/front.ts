/** Where a tool hangs from the rail, in pixels from the top left of the board. */
export interface FrontPlace {
  /** The middle between the tool's two hooks. */
  x: number;
  y: number;
  scale: number;
  /** Room for the paper tag under the tool. */
  tagWidth: number;
  /** The column it hangs in. A tag stays inside, or it would cover the words of the next one. */
  from: number;
  to: number;
}

interface FrontTool {
  /** Size of the plate in pixels at its normal scale, and where its hooks are inside that box. */
  width: number;
  height: number;
  hookX: number;
  hookY: number;
}

interface Room {
  width: number;
  /** Height that can be seen under the rail right now. */
  height: number;
}

/** Share of the width for each tool, best match first. */
const SHARES: Record<number, number[]> = { 1: [1], 2: [0.58, 0.42], 3: [0.46, 0.3, 0.24], 4: [0.4, 0.23, 0.2, 0.17] };
/** Rods of different length, so the tools do not line up like a shop shelf. */
const RODS = [40, 26, 52, 34];
export const PHONE = 600;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const fit = (tool: FrontTool, width: number, height: number, low: number, high: number) => clamp(Math.min(width / tool.width, height / tool.height), low, high);

/** Lines up the tools that match under the rail: the best one big, the others smaller beside it. */
export function frontPlaces(tools: FrontTool[], room: Room): FrontPlace[] {
  return room.width < PHONE ? onPhone(tools, room) : onDesk(tools, room);
}

function onDesk(tools: FrontTool[], { width, height }: Room): FrontPlace[] {
  const edge = Math.max(24, width * 0.03);
  const shares = SHARES[tools.length] ?? SHARES[4];
  const tall = clamp(height * 0.5, 150, 390);
  let left = edge;
  return tools.map((tool, i) => {
    const column = (width - edge * 2) * shares[i];
    const scale = fit(tool, column * (i ? 0.78 : 0.86), i ? tall * (i === 1 ? 0.66 : 0.52) : tall, 0.45, i ? 2.3 : 3);
    const place = { x: left + (column - tool.width * scale) / 2 + tool.hookX * scale, y: RODS[i] + tool.hookY * scale, scale, tagWidth: clamp(column - 40, 170, i ? 250 : 340), from: left, to: left + column };
    left += column;
    return place;
  });
}

/** On a phone the best match takes the left side with its tag, the others hang in a chain on the right. */
function onPhone(tools: FrontTool[], { width, height }: Room): FrontPlace[] {
  const edge = 14;
  const alone = tools.length === 1;
  const main = alone ? width - edge * 2 : (width - edge * 2) * 0.6;
  const tall = clamp(height * 0.34, 110, 210);
  let next = 22;
  return tools.map((tool, i) => {
    if (i === 0) {
      const scale = fit(tool, main * 0.92, tall, 0.4, 3);
      return { x: edge + (main - tool.width * scale) / 2 + tool.hookX * scale, y: 26 + tool.hookY * scale, scale, tagWidth: clamp(main - 6, 170, 250), from: edge, to: edge + main };
    }
    const column = width - edge * 2 - main - 10;
    const scale = fit(tool, column * 0.9, tall * 0.5, 0.35, 1.8);
    const place = { x: edge + main + 10 + (column - tool.width * scale) / 2 + tool.hookX * scale, y: next + tool.hookY * scale, scale, tagWidth: column, from: width - edge - column, to: width - edge };
    next += tool.height * scale + 132;
    return place;
  });
}
