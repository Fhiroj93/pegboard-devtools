"use client";

import { useEffect, useRef } from "react";
import { contactLinks } from "@/config/site";
import { Pendulums } from "@/lib/motion/pendulums";

/** Ways to reach Fhiroj, as key tags on hooks. */
export function KeyRack() {
  const root = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const pendulums = new Pendulums(root.current!);
    return () => pendulums.destroy();
  }, []);
  return (
    <ul className="rack" ref={root}>
      {contactLinks.map(({ label, href }) => (
        <li key={href}>
          <a href={href} data-swing="">
            <span className="tag-side" aria-hidden />
            <span className="tag-face">{label}</span>
          </a>
          <span className="rack-hook" aria-hidden />
        </li>
      ))}
    </ul>
  );
}
