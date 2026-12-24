import { bad, good, type Outcome } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";

export const who = ["Owner", "Group", "Everyone else"] as const;
export const what = ["Read", "Write", "Run"] as const;
/** The three rare bits in front. */
export const special = [
  { value: 4, name: "setuid", words: "Runs as the owner of the file, not as the person who starts it." },
  { value: 2, name: "setgid", words: "Runs as the group. In a folder, new files get the group of the folder." },
  { value: 1, name: "sticky", words: "In this folder people can only delete their own files, as in /tmp." },
] as const;

/** Twelve bits as one number: the special ones, then three for each of owner, group and others. */
export type Mode = number;
export const bitOf = (person: number, right: number) => 1 << (8 - person * 3 - right);

/** Reads 755, 0644, rwxr-xr-x, a line of `ls -l`, and commands such as "chmod u+x,go-w". */
export function readMode(text: string, start: Mode = 0): Outcome<Mode> {
  const input = text.trim().replace(/^(?:sudo\s+)?chmod\s+(?:-\w+\s+)*/, "");
  const octal = /^0?o?([0-7]{3,4})(?:\s|$)/.exec(input);
  if (octal) return good(parseInt(octal[1], 8));
  const letters = /^[-dlbcps]?((?:[r-][w-][xsS-]){2}[r-][w-][xtT-])[+@.]?(?:\s|$)/.exec(input);
  if (letters) {
    let mode = 0;
    [...letters[1]].forEach((sign, i) => {
      if (sign === "-") return;
      if (/[rwxst]/.test(sign)) mode |= 1 << (8 - i);
      if (/[stST]/.test(sign)) mode |= 1 << (11 - Math.floor(i / 3));
    });
    return good(mode);
  }
  if (/^[ugoa]*[+=-]/.test(input)) return readChange(input.split(/\s/)[0], start);
  if (/^[0-9]{3,4}$/.test(input)) return bad("Every digit goes from 0 to 7.", { hint: "4 is read, 2 is write, 1 is run. Add them up." });
  return bad("This is not a file mode.", { hint: "Try 755, rwxr-xr-x, u+x, or a whole line of ls -l." });
}

function readChange(text: string, start: Mode): Outcome<Mode> {
  let mode = start;
  for (const part of text.split(",")) {
    const match = /^([ugoa]*)([+=-])([rwxXst]*)$/.exec(part);
    if (!match) return bad(`“${part}” is not complete.`, { hint: "Who (u, g, o, a), then + - or =, then r, w or x." });
    const people = !match[1] || match[1].includes("a") ? "ugo" : match[1];
    let bits = 0;
    let all = 0;
    [..."ugo"].forEach((person, i) => {
      if (!people.includes(person)) return;
      all |= 7 << (6 - i * 3);
      if (match[3].includes("r")) bits |= bitOf(i, 0);
      if (match[3].includes("w")) bits |= bitOf(i, 1);
      if (/[xX]/.test(match[3])) bits |= bitOf(i, 2);
      if (match[3].includes("s") && i < 2) bits |= i === 0 ? 0o4000 : 0o2000;
    });
    if (match[3].includes("t")) bits |= 0o1000;
    mode = match[2] === "+" ? mode | bits : match[2] === "-" ? mode & ~bits : (mode & ~all) | bits;
  }
  return good(mode);
}

export const toOctal = (mode: Mode) => mode.toString(8).padStart(3, "0");

export function toLetters(mode: Mode): string {
  return who
    .map((_, person) => {
      const extra = mode & (1 << (11 - person));
      const run = mode & bitOf(person, 2);
      const mark = person === 2 ? "t" : "s";
      return `${mode & bitOf(person, 0) ? "r" : "-"}${mode & bitOf(person, 1) ? "w" : "-"}${extra ? (run ? mark : mark.toUpperCase()) : run ? "x" : "-"}`;
    })
    .join("");
}

export const toSymbols = (mode: Mode) => ["u", "g", "o"].map((person, i) => `${person}=${toLetters(mode).slice(i * 3, i * 3 + 3).replace(/-/g, "").replace(/[ST]/g, "").replace(/[st]/g, "x")}`).join(",");

export function remarksAbout(mode: Mode): Remark[] {
  const remarks: Remark[] = [];
  const say = (text: string) => remarks.push({ text });
  if ((mode & 0o777) === 0o777) say("777 lets every account on the machine change this file. It is almost never the right answer to “permission denied”. Change the owner instead.");
  else if (mode & 0o002) say("Everyone can write to it. On a shared server that means every other customer.");
  if (mode & 0o4000) say("With setuid a small bug in the program gives an attacker the rights of the owner.");
  for (const [person, name] of who.entries()) if (mode & bitOf(person, 1) && !(mode & bitOf(person, 0))) say(`${name}: may write but not read. That is allowed, but rarely meant.`);
  if (!(mode & 0o400)) say("Even the owner cannot read it.");
  return remarks;
}

export const usual = [
  { mode: 0o644, words: "Normal files, web pages" },
  { mode: 0o755, words: "Folders, programs, scripts" },
  { mode: 0o600, words: "Secrets, .env, SSH keys" },
  { mode: 0o700, words: "Private folders, ~/.ssh" },
  { mode: 0o664, words: "Files a team shares" },
  { mode: 0o440, words: "Read only, sudoers" },
] as const;
