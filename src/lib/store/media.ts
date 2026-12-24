"use client";

import { useCallback, useSyncExternalStore } from "react";
import { breakpoints, type LayoutName } from "@/lib/board/layouts";

/** Follows a media query. The server always answers `false`. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const media = matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

/** Which of the three board arrangements fits this window. The CSS decides with the same widths. */
export function useLayoutName(): LayoutName {
  const wide = useMedia(`(min-width: ${breakpoints.wide}px)`);
  const medium = useMedia(`(min-width: ${breakpoints.medium}px)`);
  return wide ? "wide" : medium ? "medium" : "narrow";
}
