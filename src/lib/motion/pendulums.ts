interface Hanging {
  element: HTMLElement;
  angle: number;
  speed: number;
  /** How quickly it swings: long things swing slowly. */
  pull: number;
  touching: boolean;
}

const GRAVITY = 2400;
const DRAG = 1.5;

/** Lets things that hang on one nail swing when the pointer brushes past. They mark themselves with `data-swing`. */
export class Pendulums {
  private readonly items: Hanging[];
  private readonly listeners = new AbortController();
  private readonly seen: IntersectionObserver;
  private request = 0;
  private last = 0;

  constructor(root: HTMLElement) {
    this.items = [...root.querySelectorAll<HTMLElement>("[data-swing]")].map((element) => ({ element, angle: 0, speed: 0, pull: GRAVITY / element.offsetHeight, touching: false }));
    root.addEventListener("pointermove", this.onMove, { signal: this.listeners.signal });
    // They are still swinging a little when you get there, as if somebody had just put the keys back.
    this.seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      this.seen.disconnect();
      this.items.forEach((item, i) => (item.speed = (i % 2 ? -1 : 1) * (1.1 + (i % 3) * 0.5)));
      this.wake();
    });
    this.seen.observe(root);
  }

  destroy() {
    this.listeners.abort();
    this.seen.disconnect();
    cancelAnimationFrame(this.request);
  }

  private readonly onMove = ({ clientX, clientY, movementX, pointerType }: PointerEvent) => {
    if (pointerType === "touch") return;
    for (const item of this.items) {
      const { left, right, top, bottom } = item.element.getBoundingClientRect();
      const inside = clientX > left && clientX < right && clientY > top && clientY < bottom;
      if (inside && !item.touching) {
        item.speed -= Math.max(-3.4, Math.min(3.4, movementX * 0.16));
        this.wake();
      }
      item.touching = inside;
    }
  };

  private wake() {
    if (this.request || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.last = 0;
    this.request = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    const seconds = this.last ? Math.min(1 / 30, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let moving = false;
    for (const item of this.items) {
      item.speed += (-item.pull * Math.sin(item.angle) - DRAG * item.speed) * seconds;
      item.angle += item.speed * seconds;
      const still = Math.abs(item.angle) < 0.002 && Math.abs(item.speed) < 0.02;
      if (still) item.angle = item.speed = 0;
      else moving = true;
      item.element.style.transform = still ? "" : `rotate(${item.angle}rad)`;
    }
    this.request = moving ? requestAnimationFrame(this.tick) : 0;
  };
}
