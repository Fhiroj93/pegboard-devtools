import { site } from "@/config/site";
import { hangFrom, size, socialImage } from "@/lib/social-image";

export { size };
export const contentType = "image/png";
export const alt = "Pegboard: big letterform tools hanging on an orange pegboard";

export default function Image() {
  const plates: ReturnType<typeof hangFrom>[] = [];
  for (const id of ["json", "jwt", "regex"] as const) {
    plates.push(hangFrom(id, (plates.at(-1)?.right ?? 24) + 28, { width: 470, height: 360 }));
  }
  return socialImage({ title: site.name, line: "Paste anything and the right tool comes down. Free and private.", plates });
}
