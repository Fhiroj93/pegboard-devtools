"use client";

import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button, CopyButton, useMoment } from "@/components/bench/buttons";
import { Ruler, TextField } from "@/components/bench/controls";
import { PassTo } from "@/components/bench/pass-to";
import { Rows } from "@/components/bench/rows";
import { useField } from "@/components/bench/tool-context";
import { copyText } from "@/lib/browser";
import { contrast, fromOklch, nearestName, readable, readColour, scaleOf, toHex, toOklch, writeHsl, writeOklch, writeRgb, type Colour } from "@/lib/colour/colour";
import "./colour.css";

const START = "#ff5a1f";
const samples: Sample[] = [
  { label: "tomato", fields: { input: "tomato" } },
  { label: "oklch", fields: { input: "oklch(62% 0.17 250)" } },
  { label: "a grey that is hard to read", fields: { input: "#9a9a9a", ground: "#ffffff" } },
];

const black: Colour = { r: 0, g: 0, b: 0, alpha: 1 };
const white: Colour = { r: 1, g: 1, b: 1, alpha: 1 };
const inkOn = (ground: Colour) => (contrast(black, ground) > contrast(white, ground) ? "#000000" : "#ffffff");

const rules = [
  { name: "Normal text", need: 4.5, level: "AA" },
  { name: "Large text, icons and edges of controls", need: 3, level: "AA" },
  { name: "Normal text, strict", need: 7, level: "AAA" },
] as const;

export default function ColourTool() {
  const [typed, setText] = useField("input", START);
  const [groundText, setGround] = useField("ground", "#1c1a17");
  const [copied, say] = useMoment();
  const text = typed || START;
  const read = readColour(text);
  const colour = read ?? readColour(START)!;
  const ground = readColour(groundText);
  const { l, c, h } = toOklch(colour);
  const hex = toHex(colour);
  const { name, exact } = nearestName(colour);
  const set = (next: Partial<{ l: number; c: number; h: number }>) => setText(toHex(fromOklch({ l, c, h, ...next }, colour.alpha)));
  const ratio = ground ? contrast(colour, ground) : 0;
  const better = ground && ratio < 4.5 ? readable(colour, ground, 4.5) : null;
  const scale = scaleOf(colour);

  return (
    <>
      <Bench samples={samples}>
        <Panes>
          <div className="paint-pot" style={{ background: hex, color: inkOn(colour) }}>
            <p>
              {exact ? "This is" : "Close to"} {name}
            </p>
            <strong>{hex.slice(1)}</strong>
          </div>
          <div className="sliders content-start">
            <div className="flex items-end gap-3">
              <TextField className="flex-1" label="Colour" mono value={typed} onChange={setText} placeholder={START} wrong={read ? null : "We cannot read this. Try #ff5a1f, rgb(255 90 31), hsl(16 100% 56%), oklch(68% 0.21 40) or a name."} />
              <label>
                <span className="sr-only">Pick a colour</span>
                <input type="color" className="h-11 w-14 border-[1.5px] border-edge bg-sink p-[3px]" value={hex.slice(0, 7)} onChange={(event) => setText(event.target.value)} />
              </label>
            </div>
            <Ruler label="Lightness" value={Math.round(l * 100)} min={0} max={100} onChange={(value) => set({ l: value / 100 })} show={(value) => `${value}%`} />
            <Ruler label="Chroma, how colourful" value={Math.round(c * 1000)} min={0} max={330} onChange={(value) => set({ c: value / 1000 })} show={(value) => (value / 1000).toFixed(3)} />
            <Ruler label="Hue" value={Math.round(h)} min={0} max={360} onChange={(value) => set({ h: value })} show={(value) => `${value}°`} />
            <Rows
              label="The same colour"
              rows={[
                { name: "Hex", value: hex },
                { name: "RGB", value: writeRgb(colour) },
                { name: "HSL", value: writeHsl(colour) },
                { name: "OKLCH", value: writeOklch(colour) },
              ]}
            />
          </div>
        </Panes>
        <section aria-labelledby="scale-title" className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="scale-title" className="text-[1.75rem] font-extrabold">
              Tints and shades
            </h2>
            <CopyButton text={() => scale.map(({ step, hex: value }) => `--colour-${step}: ${value};`).join("\n")}>Copy as CSS</CopyButton>
          </div>
          <div className="scale">
            {scale.map(({ step, hex: value, own }) => (
              <button type="button" key={step} data-own={own || undefined} style={{ background: value, color: inkOn(readColour(value)!) }} aria-label={`Copy ${value}`} onClick={async () => (await copyText(value)) && say(value)}>
                {copied === value ? "Copied" : value}
              </button>
            ))}
          </div>
          <p className="mt-2 text-soft">Same hue, even steps for the eye. The dot marks your colour. Click one to copy it.</p>
        </section>
        <Panes className="mt-10">
          <div className="contrast-sample" style={ground ? { color: hex, background: toHex(ground) } : undefined}>
            <b>{ratio.toFixed(ratio < 10 ? 2 : 1)}</b>
            <p>Can everyone read this text? One person in twelve sees less contrast than you.</p>
            <small>And this one, in the small size of a footnote?</small>
          </div>
          <section aria-labelledby="contrast-title" className="grid content-start gap-4">
            <h2 id="contrast-title" className="text-[1.75rem] font-extrabold">
              Can people read it?
            </h2>
            <TextField label="Behind the text" mono value={groundText} onChange={setGround} wrong={ground ? null : "We cannot read this colour."} />
            <div role="status">
              <ul className="rule-check tray-deep">
                {rules.map(({ name: rule, need, level }) => (
                  <li key={rule} data-pass={ratio >= need || undefined}>
                    <span>{rule}</span>
                    <b>{ratio >= need ? `Passes ${level}` : `Needs ${need} to 1`}</b>
                  </li>
                ))}
              </ul>
            </div>
            {better && (
              <p className="flex flex-wrap items-center gap-3">
                <Button main onClick={() => setText(toHex(better))}>
                  Use {toHex(better)}
                </Button>
                <span>The nearest one with the same hue that passes.</span>
              </p>
            )}
            <p className="text-soft">Counted as in WCAG 2.2, from 1 (the same colour) to 21 (black on white).</p>
          </section>
        </Panes>
      </Bench>
      <PassTo kind="colour" text={hex} first={["number-bases", "html-css"]} />
    </>
  );
}
