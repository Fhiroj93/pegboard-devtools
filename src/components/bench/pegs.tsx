"use client";

import type { ReactNode } from "react";
import "./pegs.css";

interface HolePegProps {
  on: boolean;
  /** Read out loud, for example "Bit 5, worth 32". */
  label: string;
  onFlip: () => void;
  disabled?: boolean;
  children?: ReactNode;
}

/** A hole in the board, with a peg in it when it is on. */
export function HolePeg({ on, label, onFlip, disabled, children }: HolePegProps) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="hole-peg" onClick={onFlip} disabled={disabled}>
      <i />
      {children}
    </button>
  );
}

interface BitBoardProps {
  /** Ones and zeros, the biggest first. The length is a multiple of 8. */
  bits: string;
  onFlip: (bit: number) => void;
  /** How many of the first bits belong together, for example the network part of an address. */
  part?: number;
  labelOf?: (bit: number) => string;
}

/** Bits as pegs on a piece of board, eight by eight. */
export function BitBoard({ bits, onFlip, part, labelOf = (bit) => `Bit ${bit}, worth ${2n ** BigInt(bit)}` }: BitBoardProps) {
  const bytes = Array.from({ length: bits.length / 8 }, (_, i) => i);
  return (
    <div className="bit-board" role="group" aria-label="Bits">
      {bytes.map((byte) => (
        <div key={byte} className="bit-byte">
          {[...bits.slice(byte * 8, byte * 8 + 8)].map((bit, i) => {
            const position = byte * 8 + i;
            const number = bits.length - 1 - position;
            return (
              <span key={i} className="bit" data-part={part === undefined ? undefined : position < part ? "first" : "rest"}>
                <HolePeg on={bit === "1"} label={labelOf(number)} onFlip={() => onFlip(number)} />
                <small aria-hidden>{number}</small>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
