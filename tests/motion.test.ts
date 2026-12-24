import { describe, expect, test } from "vitest";
import { glyphMetrics } from "@/lib/board/glyph-metrics";
import { knock, maxAngle, pivotOf, push, STILL, swingOnHooks, type Plate, type Swing } from "@/lib/motion/plate";
import { pull, spring, springEasing } from "@/lib/motion/spring";

const plates: [string, Plate][] = Object.entries(glyphMetrics).map(([id, metrics]) => [
  id,
  { span: metrics.span[0], mass: [metrics.mass[0], metrics.mass[1]], gyration: metrics.gyration, travel: metrics.travel },
]);

describe("a plate on two hooks", () => {
  test.each(plates)("%s comes to rest, exactly straight", (_, plate) => {
    let swing: Swing = { angle: 0, spin: 2.4 };
    let frames = 0;
    while (swing !== STILL && frames < 60 * 8) {
      swing = swingOnHooks(plate, swing, 1 / 60);
      expect(Math.abs(swing.angle)).toBeLessThanOrEqual(maxAngle(plate) + 1e-9);
      frames++;
    }
    expect(swing).toEqual({ angle: 0, spin: 0 });
    // Long enough to see, short enough not to nag.
    expect(frames).toBeGreaterThan(8);
    expect(frames).toBeLessThan(60 * 5);
  });

  test("turns about the hook that carries it", () => {
    const [, plate] = plates[0];
    expect(pivotOf(plate, 0.1)).toBe(plate.span);
    expect(pivotOf(plate, -0.1)).toBe(0);
  });

  test("loses speed at every knock and never gains any", () => {
    for (const [, plate] of plates) {
      expect(knock(plate)).toBeGreaterThanOrEqual(0);
      expect(knock(plate)).toBeLessThan(1);
    }
  });

  test("a push to the right at the bottom turns the plate anticlockwise", () => {
    const [, plate] = plates[0];
    expect(push(plate, STILL, [plate.span / 2, 10], [40, 0]).spin).toBeLessThan(0);
    expect(push(plate, STILL, [plate.span / 2, 10], [-40, 0]).spin).toBeGreaterThan(0);
  });

  test("survives a long pause between frames", () => {
    const [, plate] = plates[0];
    const swing = swingOnHooks(plate, { angle: 0.02, spin: 1 }, 0.25);
    expect(Number.isFinite(swing.angle)).toBe(true);
  });
});

describe("springs", () => {
  test("arrive at the target", () => {
    const state = spring(0);
    for (let i = 0; i < 120; i++) pull(state, 100, { pull: 170, drag: 22 }, 1 / 60);
    expect(state.value).toBeCloseTo(100, 1);
  });

  test("turn into a CSS curve that starts at 0 and ends at 1", () => {
    const { easing, duration } = springEasing({ pull: 200, drag: 18 });
    expect(easing).toMatch(/^linear\(0, .*, 1\)$/);
    expect(duration).toBeGreaterThan(200);
    expect(duration).toBeLessThan(2000);
  });
});
