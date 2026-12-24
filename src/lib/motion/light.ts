/**
 * The workshop light. Switched on, a circle of light grows out of the lamp. Switched off, the circle that
 * is left shrinks back into it. Runs inside a page transition, see `setTheme` in theme.ts.
 */
export function moveLight(on: boolean, lamp: { x: number; y: number }) {
  const reach = Math.hypot(Math.max(lamp.x, innerWidth - lamp.x), Math.max(lamp.y, innerHeight - lamp.y)) + 20;
  const small = `circle(0px at ${lamp.x}px ${lamp.y}px)`;
  const large = `circle(${reach}px at ${lamp.x}px ${lamp.y}px)`;
  document.documentElement.animate(
    { clipPath: on ? [small, large] : [large, small], zIndex: [1, 1] },
    {
      duration: 620,
      easing: on ? "cubic-bezier(0.3, 0, 0.2, 1)" : "cubic-bezier(0.6, 0, 0.6, 1)",
      fill: "both",
      pseudoElement: on ? "::view-transition-new(root)" : "::view-transition-old(root)",
    },
  );
}
