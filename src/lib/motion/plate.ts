/**
 * The physics of a plate that hangs on two hooks.
 *
 * It is not a pendulum on one nail. Pushed to one side, the plate turns about one hook while the slot on
 * the other side lifts off its hook. It falls back, knocks, and carries on about the other hook with a
 * little less speed. That is why real tools rattle on a pegboard. Engineers call this a rocking block
 * (G. W. Housner, 1963). Heavy, wide plates stop almost at once and tall, narrow ones ring for longer,
 * and nothing here is tuned by hand to get that: it follows from the shape.
 *
 * Lengths are board units (one hole to the next), angles are radians, clockwise is positive as in CSS.
 */
export interface Plate {
  /** Distance between the two hooks. */
  span: number;
  /** Centre of mass, seen from the left hook. y points down. */
  mass: readonly [number, number];
  /** Radius of gyration: how far from its centre the plate's weight is spread. */
  gyration: number;
  /** How far a hook can travel inside its slot before the plate knocks against it from below. */
  travel: number;
}

export interface Swing {
  angle: number;
  /** Turning speed in radians per second. */
  spin: number;
}

export const STILL: Swing = { angle: 0, spin: 0 };

/** Softer than the real 386 units/s², so that the eye can follow it. */
const GRAVITY = 150;
/** Air and friction, per second. */
const DRAG = 1.3;
/**
 * Hooks are round and slots have play, so a real plate behaves as if its hooks were closer together than
 * they are. Without this, wide tools would feel nailed down.
 */
const STANCE = 0.42;
/** The speed kept when a slot hits its hook from below. */
const BOUNCE = 0.35;
/** Below this speed the plate counts as still. */
const REST = 0.02;

/** Clockwise the plate hangs on its right hook, otherwise on its left. Returns that hook's x position. */
export const pivotOf = (plate: Plate, angle: number) => (angle > 0 ? plate.span : 0);

/** How far the weight lies to the side of the hook that carries it. */
const reach = (plate: Plate, pivot: number) => (plate.mass[0] - pivot) * STANCE;

/** Resistance to turning about a hook, divided by the mass. */
const inertia = (plate: Plate, pivot: number) => plate.gyration ** 2 + reach(plate, pivot) ** 2 + plate.mass[1] ** 2;

/** The part of the turning speed that survives when the weight passes from one hook to the other. */
export function knock(plate: Plate) {
  const across = reach(plate, 0) * reach(plate, plate.span);
  const kept = (plate.gyration ** 2 + plate.mass[1] ** 2 + across) / inertia(plate, 0);
  return Math.max(0, Math.min(0.9, kept));
}

export const maxAngle = (plate: Plate) => Math.asin(Math.min(0.5, plate.travel / Math.max(plate.span, 0.5)));

/** Moves the plate forward by `seconds`. Returns the same object when it is still. */
export function swingOnHooks(plate: Plate, swing: Swing, seconds: number): Swing {
  let { angle, spin } = swing;
  if (angle === 0 && Math.abs(spin) < REST) return STILL;
  const limit = maxAngle(plate);
  // Small steps, because the plate can knock several times within one frame.
  const steps = Math.max(1, Math.ceil(seconds / 0.002));
  const step = seconds / steps;
  for (let i = 0; i < steps; i++) {
    const side = angle === 0 ? Math.sign(spin) : Math.sign(angle);
    const pivot = pivotOf(plate, side);
    const lever = reach(plate, pivot) * Math.cos(angle) - plate.mass[1] * Math.sin(angle);
    spin += ((GRAVITY * lever) / inertia(plate, pivot) - DRAG * spin) * step;
    const next = angle + spin * step;
    if (next * side <= 0) {
      angle = 0;
      spin *= knock(plate);
      if (Math.abs(spin) < REST) return STILL;
      // Carry a trace of the motion over to the other hook, so the next step knows which one it is.
      angle = Math.sign(spin) * 1e-6;
    } else if (next * side >= limit) {
      angle = limit * side;
      spin *= -BOUNCE;
    } else {
      angle = next;
    }
  }
  return { angle, spin };
}

/**
 * A push at a point of the plate, for example by the pointer passing through. `point` is seen from the
 * left hook, `speed` is in units per second. `grip` says how much of the speed is passed on.
 */
export function push(plate: Plate, swing: Swing, point: readonly [number, number], speed: readonly [number, number], grip = 0.2): Swing {
  const pivot = plate.span / 2;
  const x = point[0] - pivot;
  const turn = (x * speed[1] - point[1] * speed[0]) / inertia(plate, pivot);
  const spin = Math.max(-2.6, Math.min(2.6, swing.spin + turn * grip));
  return { angle: swing.angle, spin };
}
