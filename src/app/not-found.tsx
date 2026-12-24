import type { Metadata } from "next";
import Link from "next/link";
import { PlainPage } from "@/components/site/plain-page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Nothing hangs here" };

export default function NotFound() {
  return (
    <PlainPage outline="404" title="Nothing hangs here" line="There is no tool at this address. The link may be old, or a letter is missing.">
      <p className="plain-actions">
        <Link href="/" className="press press-main">
          Back to the board
        </Link>
        <a href={`${site.repo}/issues`}>Report a broken link</a>
      </p>
    </PlainPage>
  );
}
