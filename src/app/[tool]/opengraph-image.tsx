import { hangFrom, size, socialImage } from "@/lib/social-image";
import { builtIds, isBuilt, tools } from "@/lib/tools/registry";

export { size };
export const contentType = "image/png";
export const alt = "A tool on the Pegboard";
export const generateStaticParams = () => builtIds.map((tool) => ({ tool }));

/** The letterform of the tool, as large as the board above the rail allows. */
export default async function Image({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  if (!isBuilt(tool)) return new Response(null, { status: 404 });
  const { name, line } = tools[tool];
  return socialImage({ title: name, line, plates: [hangFrom(tool, 50, { width: 1080, height: 380 })] });
}
