"use client";

import { useMemo, useRef } from "react";
import { encode } from "uqr";
import { Bench, type Sample } from "@/components/bench/bench";
import { Button, CopyButton, DownloadButton } from "@/components/bench/buttons";
import { Choice, Peg, Pick, TextField } from "@/components/bench/controls";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { download } from "@/lib/browser";
import { contrast, readColour } from "@/lib/colour/colour";
import { plural } from "@/lib/words";
import { useEarlyText } from "@/components/bench/use-early-text";
import { contentOf, pathOf, remarksAbout, svgOf, type QrKind } from "./logic";
import "./qr.css";

const samples: Sample[] = [
  { label: "a link", fields: { kind: "text", input: "https://pegboard-devtools.vercel.app" } },
  { label: "a guest Wi-Fi", fields: { kind: "wifi", ssid: "Chai Corner Guests", password: "two;sugars", security: "WPA" } },
  { label: "a contact", fields: { kind: "contact", name: "Asha Verma", phone: "+91 98765 43210", email: "asha@example.com", company: "Chai Corner" } },
];

const levels = { L: "7%", M: "15%", Q: "25%", H: "30%" } as const;

/** Makes the picture in the size it is saved in, so every square has sharp edges. */
function savePng(rows: boolean[][], dark: string, light: string, size: number) {
  const canvas = document.createElement("canvas");
  const square = Math.max(1, Math.round(size / rows.length));
  canvas.width = canvas.height = square * rows.length;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = light;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = dark;
  rows.forEach((row, y) => row.forEach((on, x) => on && pen.fillRect(x * square, y * square, square, square)));
  canvas.toBlob((blob) => blob && download("qr-code.png", blob));
}

export default function QrTool() {
  const [kind, setKind] = useChoice<QrKind>("kind", ["text", "wifi", "contact", "email", "phone"]);
  const [text, setText] = useField("input");
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEarlyText(fieldRef, text, setText);
  const [ssid, setSsid] = useField("ssid");
  const [password, setPassword] = useField("password");
  const [security, setSecurity] = useField("security", "WPA");
  const [hidden, setHidden] = useFlag("hidden");
  const [name, setName] = useField("name");
  const [phone, setPhone] = useField("phone");
  const [email, setEmail] = useField("email");
  const [company, setCompany] = useField("company");
  const [web, setWeb] = useField("web");
  const [subject, setSubject] = useField("subject");
  const [message, setMessage] = useField("message");
  const [level, setLevel] = useChoice<keyof typeof levels>("level", ["M", "L", "Q", "H"]);
  const [dark, setDark] = useField("dark", "#1c1a17");
  const [light, setLight] = useField("light", "#ffffff");
  const [size, setSize] = useField("size", "1024");

  const content = contentOf(kind, { text, ssid, password, security, hidden, name, phone, email, company, web, subject, message });
  const code = useMemo(() => {
    if (!content) return null;
    try {
      return encode(content, { ecc: level, border: 4 });
    } catch {
      return "long" as const;
    }
  }, [content, level]);
  const rows = code && code !== "long" ? code.data : null;
  const [front, ground] = [readColour(dark), readColour(light)];
  const ratio = front && ground ? contrast(front, ground) : 21;
  const inverted = front && ground ? contrast(front, { r: 0, g: 0, b: 0, alpha: 1 }) > contrast(ground, { r: 0, g: 0, b: 0, alpha: 1 }) : false;

  return (
    <>
      <Bench
        samples={samples}
        secret={["password"]}
        controls={
          <Choice
            label="Make a code for"
            value={kind}
            onChange={setKind}
            options={[
              { value: "text", label: "Link or text" },
              { value: "wifi", label: "Wi-Fi" },
              { value: "contact", label: "Contact" },
              { value: "email", label: "E-mail" },
              { value: "phone", label: "Phone" },
            ]}
          />
        }
      >
        <div className="qr">
          <div className="grid content-start gap-4">
            {kind === "text" && (
              <div className="field">
                <label htmlFor="qr-text">Link or text</label>
                <textarea ref={fieldRef} id="qr-text" className="tray" rows={5} value={text} onChange={(event) => setText(event.target.value)} placeholder="https://" spellCheck={false} />
              </div>
            )}
            {kind === "wifi" && (
              <>
                <TextField label="Name of the network" value={ssid} onChange={setSsid} />
                <Pick label="Security" value={security} onChange={setSecurity}>
                  <option value="WPA">WPA, WPA2 or WPA3</option>
                  <option value="WEP">WEP (old)</option>
                  <option value="nopass">None</option>
                </Pick>
                {security !== "nopass" && <TextField label="Password" value={password} onChange={setPassword} mono />}
                <Peg label="The network hides its name" checked={hidden} onChange={setHidden} />
              </>
            )}
            {kind === "contact" && <TextField label="Name" value={name} onChange={setName} />}
            {(kind === "contact" || kind === "phone") && <TextField label="Phone" value={phone} onChange={setPhone} type="tel" hint="With the country in front, for example +91." />}
            {(kind === "contact" || kind === "email") && <TextField label="E-mail" value={email} onChange={setEmail} type="email" />}
            {kind === "contact" && <TextField label="Company" value={company} onChange={setCompany} />}
            {kind === "contact" && <TextField label="Website" value={web} onChange={setWeb} />}
            {kind === "email" && <TextField label="Subject" value={subject} onChange={setSubject} />}
            {kind === "email" && <TextField label="Message" value={message} onChange={setMessage} />}
            <Choice label="Still works when this much is dirty or covered" value={level} onChange={setLevel} options={(["L", "M", "Q", "H"] as const).map((value) => ({ value, label: levels[value] }))} />
            <div className="flex flex-wrap gap-5">
              <label className="qr-colour">
                <input type="color" value={dark} onChange={(event) => setDark(event.target.value)} />
                Squares
              </label>
              <label className="qr-colour">
                <input type="color" value={light} onChange={(event) => setLight(event.target.value)} />
                Ground
              </label>
            </div>
          </div>
          <div>
            <div className="qr-plate" style={rows ? { background: light } : undefined}>
              {rows ? (
                <svg viewBox={`0 0 ${rows.length} ${rows.length}`} shapeRendering="crispEdges" role="img" aria-label="Your QR code">
                  <path fill={dark} d={pathOf(rows)} />
                </svg>
              ) : (
                <p>{code === "long" ? "This is too much for one code. It holds up to about 2,900 letters, fewer with more protection." : "Fill in the left side. The code appears here."}</p>
              )}
            </div>
            <div className="mt-5 flex flex-wrap items-end gap-3 pl-1">
              <Pick label="Size of the PNG" value={size} onChange={setSize}>
                <option value="512">512 pixels</option>
                <option value="1024">1,024 pixels</option>
                <option value="2048">2,048 pixels</option>
              </Pick>
              <Button main disabled={!rows} onClick={() => savePng(rows!, dark, light, Number(size))}>
                Save PNG
              </Button>
              <DownloadButton name="qr-code.svg" type="image/svg+xml" content={() => svgOf(rows!, dark, light)} disabled={!rows}>
                Save SVG
              </DownloadButton>
              <CopyButton text={() => svgOf(rows!, dark, light)} disabled={!rows}>
                Copy SVG
              </CopyButton>
            </div>
            <p className="mt-2 text-soft" role="status">
              {rows && `${plural(new Blob([content]).size, "byte")} in ${rows.length - 8} by ${rows.length - 8} squares. The code never expires, because nothing of ours stands in it.`}
            </p>
          </div>
        </div>
        {rows && <Remarks items={remarksAbout(kind, content, rows.length - 8, ratio, inverted)} />}
      </Bench>
      <PassTo kind="svg" text={rows ? svgOf(rows, dark, light) : ""} first={["svg-jsx", "image-data-uri"]} />
    </>
  );
}
