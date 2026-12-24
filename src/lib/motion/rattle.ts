import { metricsOf } from "@/lib/board/placement";
import type { ToolId } from "@/lib/tools/registry";
import { ToolBody } from "./tool-body";

interface Hung {
  body: ToolBody;
  id: ToolId;
  touching: boolean;
}

/** Makes the plates of a small piece of board rattle when the pointer passes. The big board has its own engine. */
export class Rattle {
  private hung: Hung[] = [];
  private request = 0;
  private last = 0;
  private listeners = new AbortController();

  constructor(private readonly root: HTMLElement) {
    this.collect();
    const { signal } = this.listeners;
    root.addEventListener("pointermove", this.onMove, { signal });
    root.addEventListener("pointerleave", () => this.hung.forEach((item) => (item.touching = false)), { signal });
  }

  destroy() {
    this.listeners.abort();
    cancelAnimationFrame(this.request);
  }

  /** Finds the plates again after React has changed which ones hang here. */
  collect() {
    this.hung = [...this.root.querySelectorAll<HTMLElement>("[data-plate]")].map((element) => {
      const id = element.dataset.plate as ToolId;
      return this.hung.find((item) => item.body.element === element) ?? { id, body: new ToolBody(element, metricsOf(id)), touching: false };
    });
  }

  shake(id: ToolId, spin: number) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.hung.find((item) => item.id === id)?.body.shake(spin);
    this.wake();
  }

  private onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    for (const item of this.hung) {
      const rect = item.body.element.getBoundingClientRect();
      const inside = event.clientX > rect.left && event.clientX < rect.right && event.clientY > rect.top && event.clientY < rect.bottom;
      if (inside && !item.touching) this.shake(item.id, Math.max(-2.2, Math.min(2.2, -event.movementX * 0.12 || 0.8)));
      item.touching = inside;
    }
  };

  private wake() {
    if (this.request) return;
    this.last = 0;
    this.request = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const seconds = Math.min(1 / 30, this.last ? (now - this.last) / 1000 : 1 / 60);
    this.last = now;
    let moving = false;
    for (const { body } of this.hung) {
      // The size of one unit here: the plate is `box width` units wide.
      const pitch = body.element.offsetWidth / body.metrics.box[2];
      if (body.step(seconds, pitch)) moving = true;
    }
    this.request = moving ? requestAnimationFrame(this.tick) : 0;
  };
}
