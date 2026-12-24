import { describe, expect, test } from "vitest";
import { glyphShapes, stencilShapes } from "@/lib/board/glyph-shapes";
import { layouts, type LayoutName } from "@/lib/board/layouts";
import { frontPlaces } from "@/lib/board/front";
import { arrange, isFree, metricsOf, nearestFree } from "@/lib/board/placement";
import { groups, toolIds, type ToolId } from "@/lib/tools/registry";

const names = Object.keys(layouts) as LayoutName[];

test("every tool has been cut from the typeface", () => {
  for (const id of toolIds) expect(glyphShapes[id].face.length, id).toBeGreaterThan(20);
  expect(Object.keys(stencilShapes)).toEqual(Object.keys(groups));
});

describe.each(names)("the %s board", (name) => {
  const layout = layouts[name];

  test("has every tool on whole holes", () => {
    for (const id of toolIds) {
      const spot = layout.tools[id];
      expect(spot, id).toBeDefined();
      expect(spot!.every(Number.isInteger), id).toBe(true);
    }
  });

  test("has no tools that touch each other, their names or the edge", () => {
    const arrangement = arrange(layout);
    const touching = toolIds.filter((id) => !isFree(layout, arrangement, id, arrangement[id]));
    expect(touching).toEqual([]);
  });
});

describe("moving tools", () => {
  const layout = layouts.wide;
  const start = arrange(layout);

  test("a taken spot is not offered", () => {
    expect(isFree(layout, start, "jwt", start.json)).toBe(false);
  });

  test("the nearest free spot is free, and it is the tool's own when it did not move", () => {
    expect(nearestFree(layout, start, "jwt", start.jwt)).toEqual(start.jwt);
    const spot = nearestFree(layout, start, "ids", [start.ids[0] + 3, start.ids[1]], 12);
    expect(spot).not.toBeNull();
    expect(isFree(layout, start, "ids", spot!)).toBe(true);
  });

  test("saved changes are used, and ignored when they no longer fit", () => {
    const free = nearestFree(layout, start, "ids", [start.ids[0], start.ids[1] + 6], 20)!;
    expect(arrange(layout, { ids: free }).ids).toEqual(free);
    expect(arrange(layout, { ids: start.json }).ids).toEqual(start.ids);
    expect(arrange(layout, { ids: [900, 900] }).ids).toEqual(start.ids);
  });

  test("a tool without a place gets the first free one", () => {
    const others = Object.fromEntries(Object.entries(layout.tools).filter(([id]) => id !== "lorem"));
    const arrangement = arrange({ ...layout, tools: others });
    expect(isFree(layout, arrangement, "lorem", arrangement.lorem)).toBe(true);
  });
});

test("the hooks of a tool are a whole number of holes apart", () => {
  for (const id of toolIds) {
    const { span } = metricsOf(id);
    expect(Number.isInteger(span[0]) && span[0] >= 1, id).toBe(true);
    expect(Number.isInteger(span[1]), id).toBe(true);
  }
});

describe("tools hanging from the rail", () => {
  const sizeOf = (id: ToolId, pitch: number) => {
    const { box, span } = metricsOf(id);
    return { width: box[2] * pitch, height: box[3] * pitch, hookX: (span[0] / 2 - box[0]) * pitch, hookY: -box[1] * pitch };
  };
  const rooms = [
    { name: "desktop", width: 1408, height: 640, pitch: 32 },
    { name: "short laptop", width: 1340, height: 430, pitch: 30 },
    { name: "phone", width: 378, height: 560, pitch: 21 },
    { name: "small phone with a keyboard", width: 340, height: 260, pitch: 18 },
  ];
  const sets: ToolId[][] = [["json"], ["jwt", "base64", "json"], ["text-binary", "chmod", "url", "json"], ["cron"]];

  test.each(rooms)("stay side by side on a $name", ({ width, height, pitch }) => {
    for (const ids of sets) {
      const tools = ids.map((id) => sizeOf(id, pitch));
      const boxes = frontPlaces(tools, { width, height }).map((place, i) => ({
        left: place.x - tools[i].hookX * place.scale,
        right: place.x + (tools[i].width - tools[i].hookX) * place.scale,
        top: place.y - tools[i].hookY * place.scale,
        bottom: place.y + (tools[i].height - tools[i].hookY) * place.scale,
      }));
      boxes.forEach((box, i) => {
        expect(box.left, ids[i]).toBeGreaterThanOrEqual(0);
        expect(box.right, ids[i]).toBeLessThanOrEqual(width);
        expect(box.top, ids[i]).toBeGreaterThan(0);
        for (const other of boxes.slice(i + 1)) expect(box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top, `${ids}`).toBe(true);
      });
      // The best match can be seen without scrolling.
      expect(boxes[0].bottom).toBeLessThan(height);
    }
  });
});
