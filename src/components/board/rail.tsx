"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useEarlyText } from "@/components/bench/use-early-text";
import { samples } from "@/lib/samples";
import { rail } from "@/lib/store/rail";
import { tools, type ToolId } from "@/lib/tools/registry";
import { formatBytes, plural } from "@/lib/words";
import "./rail.css";

interface RailProps {
  state: ReturnType<typeof rail.read>;
  onOpen: (id: ToolId) => void;
}

const describe = ({ text, file }: RailProps["state"]) => {
  const lines = text ? text.split("\n", 100_001).length : 0;
  const size = formatBytes(file ? file.size : new Blob([text]).size);
  return lines > 1 ? `${lines > 100_000 ? "more than 100,000" : lines.toLocaleString("en")} lines, ${size}` : size;
};

/** The steel rail with the paste line. Its heading is the prompt of the line itself. */
export function Rail({ state, onOpen }: RailProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState("");
  const { text, file, guesses, chosen, last } = state;
  const filled = Boolean(text || file);
  // Text with line breaks does not fit a line, so the rail shows the start of it without them.
  const folded = text.includes("\n") ? text.slice(0, 400).replace(/\s+/g, " ").trim() : null;
  const best = guesses[chosen];
  useEarlyText(field, text, (early) => rail.type(early));

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && filled) rail.clear();
    if (event.nativeEvent.isComposing || event.shiftKey || !best) return;
    if (event.key === "Enter") onOpen(best.tool);
    else if (event.key === "ArrowDown") rail.choose(1);
    else if (event.key === "ArrowUp") rail.choose(-1);
    else return;
    event.preventDefault();
  };

  const paste = async () => {
    field.current?.focus();
    try {
      const copied = await navigator.clipboard.readText();
      if (copied.trim()) rail.take({ text: copied, file: null });
      else setHint("There is no text on your clipboard yet. Copy something first.");
    } catch {
      setHint(matchMedia("(pointer: coarse)").matches ? "Your browser asks you to do this by hand: press and hold the line, then choose Paste." : "Your browser asks you to do this by hand: press Ctrl+V, or Cmd+V on a Mac.");
    }
  };

  const clear = () => {
    rail.clear();
    field.current?.focus();
  };

  return (
    <div className="rail-block">
      <div className="rail" data-filled={filled || undefined} data-folded={folded !== null || undefined}>
        <h1 className="rail-line">
          <label htmlFor="paste">
            <span className="rail-ask">Paste anything.</span> <span className="rail-answer">Pegboard picks the right tool.</span>
          </label>
          <i className="rail-caret" />
        </h1>
        <textarea
          id="paste"
          ref={field}
          className="rail-field"
          rows={1}
          value={file && !text ? file.name : text}
          readOnly={Boolean(file && !text)}
          onChange={(event) => {
            setHint("");
            rail.type(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onPaste={(event) => {
            const pasted = event.clipboardData.files[0];
            if (!pasted) return;
            event.preventDefault();
            void rail.takeFile(pasted);
          }}
          aria-describedby="rail-result"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {folded !== null && (
          <p className="rail-fold" aria-hidden>
            {folded}
          </p>
        )}
        {filled && <p className="rail-size">{file ? `${file.name}, ${describe(state)}` : describe(state)}</p>}
        <div className="rail-keys">
          {filled ? (
            <>
              <button type="button" className="key key-quiet" onClick={clear}>
                Clear
              </button>
              {best && (
                <button type="button" className="key" onClick={() => onOpen(best.tool)}>
                  Open
                </button>
              )}
            </>
          ) : (
            <button type="button" className="key" onClick={paste}>
              Paste
            </button>
          )}
        </div>
      </div>
      <div className="lip">
        <p id="rail-result" className="lip-result" role="status">
          {best ? (
            <>
              <b>{best.reason}</b> {guesses.length > 1 ? <span className="lip-keys">Enter opens {tools[best.tool].name}. Up and down choose another.</span> : null}
              <span className="sr-only">{plural(guesses.length, "tool fits", "tools fit")}.</span>
            </>
          ) : filled ? (
            "Nothing fits this yet. Keep typing, or pick a tool from the board."
          ) : (
            hint
          )}
        </p>
        {!filled && !hint && (
          <div className="lip-samples">
            <span>
              <span className="lip-long">No text at hand? </span>Try
            </span>
            {last && (
              <button type="button" onClick={() => rail.take(last)}>
                the last one again
              </button>
            )}
            {samples.map(({ label, make }) => (
              <button type="button" key={label} onClick={() => rail.take({ text: make(), file: null })}>
                {label}
              </button>
            ))}
            <button type="button" onClick={() => picker.current?.click()}>
              a file
            </button>
            <input ref={picker} type="file" className="hidden" aria-label="Choose a file" onChange={(event) => event.target.files?.[0] && void rail.takeFile(event.target.files[0])} />
          </div>
        )}
      </div>
    </div>
  );
}
