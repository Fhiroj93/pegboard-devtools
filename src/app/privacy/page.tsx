import type { Metadata } from "next";
import { PlainPage } from "@/components/site/plain-page";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What you paste into Pegboard stays in your browser tab. No accounts, no cookies, no tracking.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <PlainPage title="What you paste stays with you" line="Every tool works inside your browser tab. Nothing you type, paste or drop is sent anywhere.">
      <section>
        <h2>Your content</h2>
        <div>
          <p>It is kept in the memory of the tab, so you can take a result from one tool to the next. When you close or reload the tab, it is gone. It is never saved, not even on your own computer.</p>
          <p>“Copy a link” puts your text into the link itself, behind the # sign. Browsers do not send that part to the server, but anyone who gets the link can read it.</p>
          <p>Tokens, passwords and keys are safe to paste here for the same reason. The pages may only talk to the server they came from, and they have no code that sends your content there.</p>
        </div>
      </section>
      <section>
        <h2>What is remembered</h2>
        <div>
          <p>Your browser keeps three small notes for you: light or dark, where you hung the tools on the board, and the names of tools you pinned or used last. Clear the data of this site in your browser and they are gone.</p>
          <p>There are no cookies, no accounts, no ads and no visitor counters.</p>
        </div>
      </section>
      <section>
        <h2>The server</h2>
        <div>
          <p>The pages come from Vercel. Like any web server, it sees your internet address and which page you open. Fonts and code come from the same place, so no other company hears about your visit.</p>
        </div>
      </section>
      <section>
        <h2>Check it yourself</h2>
        <div>
          <p>Open a tool, switch off your internet connection and go on working. Or keep the network panel of your browser open while you paste. All the code is on GitHub.</p>
          <p>
            <a href={site.repo}>Read the code</a>, or <a href={`${site.repo}/issues`}>ask a question</a>.
          </p>
        </div>
      </section>
    </PlainPage>
  );
}
