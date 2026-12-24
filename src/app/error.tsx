"use client";

import { PlainPage } from "@/components/site/plain-page";
import { site } from "@/config/site";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <PlainPage title="This tool fell off its hook" line="Something went wrong on this page. What you pasted was not sent anywhere.">
      <p>The message was: {error.message || error.digest || "no message"}</p>
      <p className="plain-actions">
        <button type="button" className="press press-main" onClick={retry}>
          Hang it up again
        </button>
        <a href={`${site.repo}/issues`}>Report a problem</a>
      </p>
    </PlainPage>
  );
}
