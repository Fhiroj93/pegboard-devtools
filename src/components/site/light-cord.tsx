"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { Cord } from "@/lib/motion/cord";
import { moveLight } from "@/lib/motion/light";
import { useTheme } from "@/lib/theme";

/** The light switch: a pull cord at the top right. Pull it, click it, or press Enter or Space on it. */
export function LightCord() {
  const { theme, setTheme } = useTheme();
  const root = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const rope = useRef<SVGPathElement>(null);

  const pull = useEffectEvent(() => {
    const next = theme === "dark" ? "light" : "dark";
    const { left, top } = root.current!.getBoundingClientRect();
    void setTheme(next, () => moveLight(next === "light", { x: left, y: Math.max(0, top) }));
  });

  useEffect(() => {
    const length = root.current!.offsetHeight;
    const cord = new Cord(root.current!, handle.current!, rope.current!, length, () => pull());
    return () => cord.destroy();
  }, []);

  return (
    <div className="cord" ref={root}>
      <svg className="cord-rope" aria-hidden focusable="false">
        <path ref={rope} d="M0 -4L0 60" />
      </svg>
      <button ref={handle} type="button" role="switch" aria-checked={theme === "light"} aria-label="Workshop light" className="cord-handle" draggable={false}>
        <svg viewBox="0 0 24 34" aria-hidden focusable="false">
          <path className="cord-side" d="M9 2h7l4 25-4 6H4l-3-4 5-25z" transform="translate(-1.5 1.5)" />
          <path className="cord-face" d="M9 1h6l5 25-3.5 5h-9L4 26z" />
          <path className="cord-shine" d="M12 6l0 18" />
        </svg>
      </button>
    </div>
  );
}
