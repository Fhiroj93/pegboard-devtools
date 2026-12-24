import { isToolId, type ToolId } from "@/lib/tools/registry";
import { Store } from "./store";

interface Visits {
  recent: readonly ToolId[];
  pinned: readonly ToolId[];
}

const KEY = "pegboard-visits";
const NONE: Visits = { recent: [], pinned: [] };
const RECENT_LIMIT = 6;

const onlyIds = (list: unknown) => (Array.isArray(list) ? list.filter((id): id is ToolId => typeof id === "string" && isToolId(id)) : []);

function load(): Visits {
  if (typeof localStorage === "undefined") return NONE;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Visits> | null;
    return saved ? { recent: onlyIds(saved.recent), pinned: onlyIds(saved.pinned) } : NONE;
  } catch {
    return NONE;
  }
}

/** Which tools were opened and pinned. Names of tools only, never what was typed into them. */
export const visits = new Store<Visits>(load(), NONE);

function save(next: Visits) {
  visits.write(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is full or switched off. The list still works until the page reloads.
  }
}

export function noteVisit(id: ToolId) {
  const { recent, pinned } = visits.read();
  if (recent[0] !== id) save({ pinned, recent: [id, ...recent.filter((other) => other !== id)].slice(0, RECENT_LIMIT) });
}

export function togglePin(id: ToolId) {
  const { recent, pinned } = visits.read();
  save({ recent, pinned: pinned.includes(id) ? pinned.filter((other) => other !== id) : [...pinned, id] });
}
