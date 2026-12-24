"use client";

import { useCallback, useSyncExternalStore } from "react";

const never = () => null;

/** The time, in whole steps, for things that count along. Null on the server and in the first moment on the page. */
export function useNow(step = 1000): number | null {
  const subscribe = useCallback(
    (tell: () => void) => {
      let timer: ReturnType<typeof setTimeout>;
      // Each round is set anew, so that the clock changes together with the real second.
      const next = () => {
        timer = setTimeout(() => {
          if (!document.hidden) tell();
          next();
        }, step - (Date.now() % step) + 2);
      };
      next();
      document.addEventListener("visibilitychange", tell);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", tell);
      };
    },
    [step],
  );
  const read = useCallback(() => Math.floor(Date.now() / step) * step, [step]);
  return useSyncExternalStore<number | null>(subscribe, read, never);
}
