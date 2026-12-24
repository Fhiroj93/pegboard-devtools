"use client";

import { useEffect, type ReactNode } from "react";
import { benchOf, type Fields } from "@/lib/store/bench";
import { fromFragment, isShared, toFragment } from "@/lib/share";
import { Button, useMoment } from "./buttons";
import { useToolId } from "./tool-context";
import "./bench.css";

export interface Sample {
  label: string;
  fields: Fields;
}

interface BenchProps {
  children: ReactNode;
  /** Settings of the tool, on the left of the bar. */
  controls?: ReactNode;
  samples?: readonly Sample[];
  /** Fields that never go into a share link, such as a signing secret. */
  secret?: readonly string[];
  /** Set to false for tools where a link makes no sense, for example passwords. */
  share?: boolean;
}

/** The workbench under every tool: a bar with settings, samples and a share link, and the tool itself. */
export function Bench({ children, controls, samples = [], secret, share = true }: BenchProps) {
  const id = useToolId();

  // Someone opened a link that carries the content after the #.
  useEffect(() => {
    const restore = async () => {
      if (!isShared(location.hash)) return;
      const fields = await fromFragment(location.hash);
      if (fields) benchOf(id).write({ ...benchOf(id).read(), ...fields });
    };
    void restore();
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, [id]);

  return (
    <div className="bench">
      {(controls || samples.length > 0 || share) && (
        <div className="bench-bar">
          <div className="bench-controls">{controls}</div>
          <div className="bench-extras">
            <Samples samples={samples} />
            {share && <ShareButton secret={secret} />}
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

function Samples({ samples }: { samples: readonly Sample[] }) {
  const bench = benchOf(useToolId());
  if (!samples.length) return null;
  return (
    <p className="samples">
      Try{" "}
      {samples.map(({ label, fields }) => (
        <button type="button" key={label} onClick={() => bench.write({ ...bench.read(), ...fields })}>
          {label}
        </button>
      ))}
    </p>
  );
}

const WITH_CARE = "Link copied. Your text is inside the link, so only send it to people who may read it.";

function ShareButton({ secret = [] }: { secret?: readonly string[] }) {
  const bench = benchOf(useToolId());
  const [word, say] = useMoment(7000);
  const share = async () => {
    const fields = Object.fromEntries(Object.entries(bench.read()).filter(([name, value]) => value && !secret.includes(name)));
    if (!Object.keys(fields).length) return say("There is nothing to share yet.");
    const fragment = await toFragment(fields);
    if (!fragment) return say("This is too long for a link. Download it and send the file.");
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname + fragment);
      say(WITH_CARE);
    } catch {
      say("Your browser did not let us copy the link.");
    }
  };
  return (
    <span className="share">
      <Button onClick={share}>Copy a link</Button>
      <span className="share-note" role="status">
        {word}
      </span>
    </span>
  );
}

/** Two trays next to each other, or one above the other on a phone. */
export function Panes({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`panes ${className}`}>{children}</div>;
}
