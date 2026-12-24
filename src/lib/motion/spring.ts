/** A damped spring for one number. Used for everything that travels: tools, tags, the counter's wheels. */
export interface Spring {
  value: number;
  speed: number;
}

export interface SpringFeel {
  /** How hard it pulls towards the target. */
  pull: number;
  /** How quickly the movement dies out. 2 * sqrt(pull) stops without overshooting. */
  drag: number;
}

export const spring = (value: number): Spring => ({ value, speed: 0 });

/** Moves the spring forward and returns its acceleration, which the tools use to lean while they fly. */
export function pull(state: Spring, target: number, { pull: stiffness, drag }: SpringFeel, seconds: number): number {
  const steps = Math.max(1, Math.ceil(seconds / 0.004));
  const step = seconds / steps;
  let acceleration = 0;
  for (let i = 0; i < steps; i++) {
    acceleration = (target - state.value) * stiffness - state.speed * drag;
    state.speed += acceleration * step;
    state.value += state.speed * step;
  }
  return acceleration;
}

export function settled(state: Spring, target: number, tolerance: number) {
  return Math.abs(target - state.value) < tolerance && Math.abs(state.speed) < tolerance * 12;
}

/** Puts the spring exactly on its target. */
export function rest(state: Spring, target: number) {
  state.value = target;
  state.speed = 0;
}

/**
 * The same spring as a CSS easing, for elements that CSS moves on its own. Returns a \`linear()\` curve
 * and how long it takes in milliseconds.
 */
export function springEasing(feel: SpringFeel, points = 32) {
  const state = spring(0);
  const samples: number[] = [0];
  let time = 0;
  while (time < 3 && !settled(state, 1, 0.002)) {
    pull(state, 1, feel, 1 / 120);
    samples.push(state.value);
    time += 1 / 120;
  }
  const curve = Array.from({ length: points + 1 }, (_, i) => samples[Math.round((i / points) * (samples.length - 1))]);
  curve[points] = 1;
  return { easing: `linear(${curve.map((value) => Number(value.toFixed(4))).join(", ")})`, duration: Math.round(time * 1000) };
}
