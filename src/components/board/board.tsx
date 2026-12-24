"use client";

import { useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { layouts, type LayoutName, type Spot as Hole } from "@/lib/board/layouts";
import { arrange, isFree, type Arrangement } from "@/lib/board/placement";
import type { Guess } from "@/lib/detect";
import { BoardEngine } from "@/lib/motion/board-engine";
import { takeReturn } from "@/lib/motion/returning";
import { useLayoutName } from "@/lib/store/media";
import { rail } from "@/lib/store/rail";
import { moveTool, ownSpots, putAllBack } from "@/lib/store/spots";
import { useStore } from "@/lib/store/store";
import { groups, tools, toolsIn, type Group, type ToolId } from "@/lib/tools/registry";
import { Front } from "./front";
import { Paint } from "./paint";
import { glyphStyle, OutlineArt } from "./plate-art";
import { Spot } from "./spot";

const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

interface BoardProps {
  /** Tools that fit the content on the rail, best first. */
  front: readonly Guess[];
  chosen: number;
}

/** The pegboard. React draws it, BoardEngine moves it. */
export function Board({ front, chosen }: BoardProps) {
  const frame = useRef<HTMLDivElement>(null);
  const engine = useRef<BoardEngine>(null);
  const name = useLayoutName();
  const own = useStore(ownSpots);
  const boards = useMemo<Record<LayoutName, Arrangement>>(
    () => ({ wide: arrange(layouts.wide, own.wide), medium: arrange(layouts.medium, own.medium), narrow: arrange(layouts.narrow, own.narrow) }),
    [own],
  );
  const [ghost, setGhost] = useState<{ id: ToolId; spot: Hole } | null>(null);
  const [fresh, setFresh] = useState<ToolId | null>(null);
  const [said, say] = useState("");
  // There is room for four tools under a wide rail, and for three on a phone.
  const shown = front.slice(0, name === "narrow" ? 3 : 4);
  const order = shown.map((guess) => guess.tool).join(" ");

  const hang = (id: ToolId, spot: Hole) => {
    moveTool(name, id, spot);
    setFresh(id);
    say(`${tools[id].name} moved to column ${spot[0] + 1}, row ${spot[1] + 1}.`);
  };

  const boardNow = useEffectEvent(() => boards[name]);
  const hangNow = useEffectEvent(hang);
  const start = useEffectEvent((element: HTMLDivElement) => {
    const board = new BoardEngine(element, layouts[name], boards[name], {
      hover: (id, spot) => setGhost(spot && { id, spot }),
      drop: (id, spot) => {
        setGhost(null);
        const [column, row] = boardNow()[id];
        if (spot && (spot[0] !== column || spot[1] !== row)) hangNow(id, spot);
      },
    });
    const back = takeReturn();
    if (back) board.flyHome(back.id, back.from);
    else board.greet();
    return board;
  });

  useLayoutEffect(() => {
    const board = start(frame.current!);
    engine.current = board;
    return () => board.destroy();
  }, []);
  useLayoutEffect(() => engine.current?.setBoard(layouts[name], boards[name]), [name, boards]);
  useLayoutEffect(() => engine.current?.present(order ? (order.split(" ") as ToolId[]) : []), [order, name]);
  // The content went with the visitor to a tool, so the rail is free when they come back.
  useLayoutEffect(() => () => rail.leave(), []);

  /** Shift and an arrow key moves the tool that has the focus. */
  const onKeyDown = (event: KeyboardEvent) => {
    const id = (event.target as Element).closest<HTMLElement>("[data-tool]")?.dataset.tool as ToolId | undefined;
    const step = ARROWS[event.key];
    if (!id || !step || !event.shiftKey) return;
    event.preventDefault();
    const [column, row] = boards[name][id];
    for (let i = 1; i <= 12; i++) {
      const spot: Hole = [column + step[0] * i, row + step[1] * i];
      if (!isFree(layouts[name], boards[name], id, spot)) continue;
      hang(id, spot);
      engine.current?.knock(id);
      return;
    }
    say(`No free place for ${tools[id].name} on that side.`);
  };

  const moved = Object.keys(own[name] ?? {}).length;
  return (
    <div className="board-frame" ref={frame} data-matched={front.length ? "" : undefined} onKeyDown={onKeyDown}>
      <Paint name="wide" />
      <Paint name="medium" />
      <Paint name="narrow" />
      <div className="holes" />
      <Front guesses={shown} chosen={chosen} />
      <p id="board-help" className="sr-only">
        Drag a tool to hang it somewhere else. With the keyboard, hold Shift and press an arrow key.
      </p>
      {(Object.keys(groups) as Group[]).map((group) => (
        <ul key={group} aria-label={groups[group]} aria-describedby="board-help">
          {toolsIn(group).map(({ id }) => (
            <Spot key={id} id={id} boards={boards} fresh={fresh === id} />
          ))}
        </ul>
      ))}
      <div className="veil" />
      {ghost && <Ghost {...ghost} />}
      {moved > 0 && (
        <button type="button" className="board-reset" onClick={() => putAllBack(name)}>
          You moved {moved === 1 ? "one tool" : `${moved} tools`}. Put everything back.
        </button>
      )}
      <p className="sr-only" role="status">
        {said}
      </p>
    </div>
  );
}

/** Shows where the tool in your hand would hang. */
function Ghost({ id, spot: [column, row] }: { id: ToolId; spot: Hole }) {
  return (
    <div className="ghost" style={{ ...glyphStyle(id), left: `calc(${column + 0.5} * var(--p))`, top: `calc(${row + 0.5} * var(--p))` }}>
      <OutlineArt id={id} />
    </div>
  );
}
