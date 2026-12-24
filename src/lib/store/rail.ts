import type { Guess } from "@/lib/detect/guess";
import type { ToolId } from "@/lib/tools/registry";
import { handOver, type Content } from "./bench";
import { Store, useStore } from "./store";

interface RailState extends Content {
  guesses: readonly Guess[];
  /** Which of the guesses Enter will open. */
  chosen: number;
  /** What was on the rail before the last tool was opened, so it can be used again. */
  last: Content | null;
}

const EMPTY: RailState = { text: "", file: null, guesses: [], chosen: 0, last: null };
/** Long enough to skip most single keys, short enough to feel immediate. */
const TYPING_PAUSE = 130;

const TEXT_LIMIT = 8_000_000;

/** The rules can read a dozen formats, so they come in a file of their own, right after the page has started. */
let detection: typeof import("@/lib/detect") | null = null;
export const loadDetection = async () => void (detection = await import("@/lib/detect"));

async function readIfText(file: File): Promise<string> {
  if (file.size > TEXT_LIMIT) return "";
  const start = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  return start.includes(0) || /^(image\/(?!svg)|audio|video|font)/.test(file.type) ? "" : file.text();
}

/** The paste line on the rail. Pasting is answered at once, typing after a very short pause. */
class Rail extends Store<RailState> {
  private timer: ReturnType<typeof setTimeout> | undefined;

  type(text: string) {
    const pasted = text.length - this.read().text.length > 6;
    this.change({ text, file: null });
    clearTimeout(this.timer);
    if (pasted || !text.trim()) this.look();
    else this.timer = setTimeout(() => this.look(), TYPING_PAUSE);
  }

  take(content: Content) {
    clearTimeout(this.timer);
    this.change(content);
    this.look();
  }

  /** Text files are read, so that their content can be recognised. Anything else is known by its first bytes. */
  async takeFile(file: File) {
    this.take({ text: await readIfText(file), file });
  }

  choose(step: number) {
    const { guesses, chosen } = this.read();
    if (guesses.length) this.change({ chosen: (chosen + step + guesses.length) % guesses.length });
  }

  clear() {
    clearTimeout(this.timer);
    this.write({ ...EMPTY, last: this.read().last });
  }

  /** Whatever is on the rail goes along to the tool that is about to open. */
  passTo(id: ToolId) {
    const { text, file } = this.read();
    if (text || file) handOver(id, { text, file });
  }

  /** The visitor left with the content. The rail is free again but remembers it. */
  leave() {
    const { text, file } = this.read();
    if (!text && !file) return;
    clearTimeout(this.timer);
    this.write({ ...EMPTY, last: { text, file } });
  }

  private look() {
    if (!detection) return void loadDetection().then(() => this.look());
    const { text, file } = this.read();
    this.change({ guesses: file ? detection.detectFile(file, text) : detection.detect(text, new Date()), chosen: 0 });
  }

  private change(part: Partial<RailState>) {
    this.write({ ...this.read(), ...part });
  }
}

export const rail = new Rail(EMPTY);
export const useRail = () => useStore(rail);
