"use client";

import DOMPurify from "dompurify";
import { memo, useEffect, useRef, type MouseEvent } from "react";
import { useMainField } from "@/components/bench/tool-context";
import { ScrollPair } from "@/lib/motion/scroll-pair";
import type { Block } from "./logic";

/**
 * Makes foreign HTML safe to show. Pictures from other servers become their description, because this page
 * never contacts anyone.
 */
function makeSafe(html: string): string {
  const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ["style", "form", "button", "textarea", "select"], FORBID_ATTR: ["style"], RETURN_DOM_FRAGMENT: true });
  if (!clean) return "";
  for (const picture of clean.querySelectorAll("img")) {
    const address = picture.getAttribute("src") ?? "";
    if (/^(data|blob):/.test(address)) continue;
    const note = document.createElement("span");
    note.className = "picture";
    note.textContent = picture.alt || "A picture without a description";
    const place = document.createElement("small");
    place.textContent = `Not loaded: ${address}`;
    note.append(place);
    picture.replaceWith(note);
  }
  for (const link of clean.querySelectorAll("a[href]:not([href^='#'])")) {
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noreferrer");
  }
  // Boxes of a task list have no words of their own, and long code has to scroll with the keyboard too.
  for (const task of clean.querySelectorAll("input")) task.setAttribute("aria-label", task.hasAttribute("checked") ? "Done" : "Not done");
  for (const code of clean.querySelectorAll("pre")) code.setAttribute("tabindex", "0");
  const box = document.createElement("div");
  box.append(clean);
  return box.innerHTML;
}

const Piece = memo(function Piece({ html, line }: Block) {
  return <div data-line={line} dangerouslySetInnerHTML={{ __html: makeSafe(html) }} />;
});

/** The finished page. It scrolls together with the text next to it. */
export function Preview({ blocks }: { blocks: readonly Block[] }) {
  const page = useRef<HTMLDivElement>(null);
  const field = useMainField();

  useEffect(() => {
    if (!field.current || !page.current) return;
    const pair = new ScrollPair(field.current, page.current);
    return () => pair.destroy();
  }, [field]);

  /** Links to headings stay inside the preview instead of moving the whole site. */
  const onClick = (event: MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href^='#']");
    if (!link) return;
    event.preventDefault();
    const target = decodeURIComponent(link.hash.slice(1));
    page.current?.querySelector(`[id="${CSS.escape(target)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="page tray-deep" ref={page} tabIndex={0} role="region" aria-label="Preview of the page" onClick={onClick}>
      {blocks.map((block, i) => (
        <Piece key={i} {...block} />
      ))}
    </div>
  );
}
