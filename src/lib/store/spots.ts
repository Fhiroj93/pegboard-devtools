import type { LayoutName, Spot } from "@/lib/board/layouts";
import { SPOTS_KEY } from "@/lib/board/spots-script";
import type { ToolId } from "@/lib/tools/registry";
import { Store } from "./store";

type Moved = Readonly<Partial<Record<ToolId, Spot>>>;
type OwnSpots = Readonly<Partial<Record<LayoutName, Moved>>>;

const NONE: OwnSpots = {};

function load(): OwnSpots {
  if (typeof localStorage === "undefined") return NONE;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SPOTS_KEY) ?? "{}");
    return saved && typeof saved === "object" ? (saved as OwnSpots) : NONE;
  } catch {
    return NONE;
  }
}

/** The tools a visitor has moved, for each width of board. Only the changes are stored. */
export const ownSpots = new Store<OwnSpots>(load(), NONE);

function save(next: OwnSpots) {
  ownSpots.write(next);
  try {
    localStorage.setItem(SPOTS_KEY, JSON.stringify(next));
  } catch {
    // Storage is full or switched off. The arrangement still holds until the page reloads.
  }
}

export const moveTool = (layout: LayoutName, id: ToolId, spot: Spot) => save({ ...ownSpots.read(), [layout]: { ...ownSpots.read()[layout], [id]: spot } });
export const putAllBack = (layout: LayoutName) => save({ ...ownSpots.read(), [layout]: {} });
