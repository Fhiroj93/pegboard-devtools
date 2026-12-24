"use client";

import { useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { useEarlyText } from "./use-early-text";

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (next: T) => void;
  /** Hides the label from the eye, not from screen readers. */
  quiet?: boolean;
}

/** One of a few. Built from radio buttons, looks like the keys of an old radio: the chosen one stays down. */
export function Choice<T extends string>({ label, options, value, onChange, quiet }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend className={quiet ? "sr-only" : "choice-label"}>{label}</legend>
      <span className="choice-keys">
        {options.map((option) => (
          <label key={option.value} className="choice-key">
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </span>
    </fieldset>
  );
}

/** Yes or no: a hole, and a peg in it. */
export function Peg({ label, checked, onChange, disabled }: { label: ReactNode; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <label className="peg">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <i />
      <span>{label}</span>
    </label>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & { label: ReactNode; value: string; onChange: (next: string) => void; mono?: boolean; hint?: ReactNode; wrong?: string | null };

/** One line of text with a label above it. `wrong` says what is wrong with it. */
export function TextField({ label, value, onChange, mono, hint, wrong, className = "", ...rest }: FieldProps) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  useEarlyText(field, value, onChange);
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <input
        ref={field}
        id={id}
        className={`tray ${mono ? "font-mono" : ""}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={wrong ? true : undefined}
        aria-describedby={wrong || hint ? `${id}-hint` : undefined}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        {...rest}
      />
      {(wrong || hint) && (
        <p id={`${id}-hint`} className={wrong ? "field-wrong" : "field-hint"}>
          {wrong || hint}
        </p>
      )}
    </div>
  );
}

type PickProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & { label: ReactNode; value: string; onChange: (next: string) => void; children: ReactNode };

export function Pick({ label, value, onChange, children, className = "", ...rest }: PickProps) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <select id={id} className="tray" value={value} onChange={(event) => onChange(event.target.value)} {...rest}>
        {children}
      </select>
    </div>
  );
}

interface RulerProps {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  /** How the number is written, for example with "px". */
  show?: (value: number) => string;
}

/** A slider on a steel rule. */
export function Ruler({ label, value, min, max, step = 1, onChange, show = String }: RulerProps) {
  const id = useId();
  return (
    <div className="ruler">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{show(value)}</output>
      <input id={id} type="range" value={value} min={min} max={max} step={step} onChange={(event) => onChange(Number(event.target.value))} aria-valuetext={show(value)} />
    </div>
  );
}
