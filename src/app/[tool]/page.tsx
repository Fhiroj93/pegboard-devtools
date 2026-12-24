import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { ToolProvider } from "@/components/bench/tool-context";
import { ToolHead } from "@/components/bench/tool-head";
import { notes } from "@/lib/tools/notes";
import { isToolId, toolIds, tools } from "@/lib/tools/registry";
import { ToolView } from "@/lib/tools/views";

/** All addresses are known, so every page is made when the site is built. */
export const ensureStatic = "navigation";
/** The plate flies from the board onto this page, so the page has to arrive complete and not in two steps. */
export const instant = false;
export const generateStaticParams = () => toolIds.map((tool) => ({ tool }));

export async function generateMetadata({ params }: PageProps<"/[tool]">): Promise<Metadata> {
  const { tool } = await params;
  if (!isToolId(tool)) return {};
  const { title, line } = tools[tool];
  return {
    title,
    description: `${line} Free, runs in your browser, no sign-up.`,
    alternates: { canonical: `/${tool}` },
    openGraph: { title, description: line, url: `/${tool}` },
    twitter: { card: "summary_large_image", title, description: line },
  };
}

export default async function ToolPage({ params }: PageProps<"/[tool]">) {
  const { tool } = await params;
  if (!isToolId(tool)) notFound();
  return (
    <main id="main" key={tool}>
      <ToolHead id={tool} />
      <ViewTransition enter="rise" default="none">
        <div>
          <ToolProvider id={tool}>
            <ToolView id={tool} />
          </ToolProvider>
          <Notes list={notes[tool] ?? []} />
        </div>
      </ViewTransition>
    </main>
  );
}

function Notes({ list }: { list: readonly { title: string; text: string }[] }) {
  if (!list.length) return null;
  return (
    <section className="notes" aria-labelledby="notes-title">
      <h2 id="notes-title">Good to know</h2>
      <dl>
        {list.map(({ title, text }) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
