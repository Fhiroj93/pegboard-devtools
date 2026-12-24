import type { Remark } from "@/lib/remark";

export type QrKind = "text" | "wifi" | "contact" | "email" | "phone";

export interface QrFields {
  text: string;
  ssid: string;
  password: string;
  security: string;
  hidden: boolean;
  name: string;
  phone: string;
  email: string;
  company: string;
  web: string;
  subject: string;
  message: string;
}

/** These signs have a meaning in the Wi-Fi format, so they get a backslash. */
const wifi = (text: string) => text.replace(/([\\;,:"])/g, "\\$1");
const card = (text: string) => text.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");

/** What stands in the code. Phones understand these forms without an extra app. */
export function contentOf(kind: QrKind, fields: QrFields): string {
  const { text, ssid, password, security, hidden, name, phone, email, company, web, subject, message } = fields;
  if (kind === "text") return text.trim();
  if (kind === "wifi") return ssid ? `WIFI:T:${security};S:${wifi(ssid)};${security === "nopass" ? "" : `P:${wifi(password)};`}${hidden ? "H:true;" : ""};` : "";
  if (kind === "phone") return phone.trim() && `tel:${phone.replace(/[^\d+]/g, "")}`;
  if (kind === "email") {
    const query = [subject && `subject=${encodeURIComponent(subject)}`, message && `body=${encodeURIComponent(message)}`].filter(Boolean).join("&");
    return email.trim() && `mailto:${email.trim()}${query && `?${query}`}`;
  }
  if (!name.trim()) return "";
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop()! : "";
  return ["BEGIN:VCARD", "VERSION:3.0", `N:${card(last)};${card(words.join(" "))};;;`, `FN:${card(name.trim())}`, company && `ORG:${card(company)}`, phone && `TEL;TYPE=CELL:${phone.replace(/[^\d+]/g, "")}`, email && `EMAIL:${email.trim()}`, web && `URL:${web.trim()}`, "END:VCARD"].filter(Boolean).join("\n");
}

/** Neighbouring dark squares of a row become one rectangle. That keeps the file small and leaves no hairlines. */
export function pathOf(rows: readonly (readonly boolean[])[]): string {
  let path = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let end = x;
      while (row[end]) end++;
      path += `M${x} ${y}h${end - x}v1H${x}z`;
      x = end;
    }
  });
  return path;
}

export const svgOf = (rows: readonly (readonly boolean[])[], dark: string, light: string, size = 1024) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${rows.length} ${rows.length}" shape-rendering="crispEdges"><path fill="${light}" d="M0 0h${rows.length}v${rows.length}H0z"/><path fill="${dark}" d="${pathOf(rows)}"/></svg>\n`;

export function remarksAbout(kind: QrKind, content: string, squares: number, contrast: number, darkIsLighter: boolean): Remark[] {
  const remarks: Remark[] = [];
  if (darkIsLighter) remarks.push({ text: "The squares are lighter than the ground. Many scanners only read dark squares on a light ground." });
  if (contrast < 4) remarks.push({ text: `The two colours are close to each other (${contrast.toFixed(1)} to 1). Use at least 4 to 1, more when it is printed.` });
  if (squares > 65) remarks.push({ text: `This code has ${squares} squares on each side. Print it at least ${Math.ceil(squares * 0.05 + 0.5)} cm wide, or put less into it.` });
  if (kind === "wifi") remarks.push({ text: "Everyone who can scan or photograph this code gets the Wi-Fi password." });
  if (kind === "text" && /^(?:www\.|[\w-]+\.(?:com|org|net|in|dev|app|io)(?:\/|$))/i.test(content)) remarks.push({ text: "Write https:// in front. Without it some phones search for the text instead of opening the page." });
  return remarks;
}
