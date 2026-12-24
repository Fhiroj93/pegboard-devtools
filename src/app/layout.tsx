import type { Metadata, Viewport } from "next";
import { GlyphSprite } from "@/components/board/glyph-sprite";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { site } from "@/config/site";
import { spotsScript } from "@/lib/board/spots-script";
import { themeScript } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";
import "@/components/board/board.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.author.name, url: site.author.github }],
  creator: site.author.name,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: site.name, title: site.title, description: site.description, locale: "en" },
  twitter: { card: "summary_large_image", title: site.title, description: site.description },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ff5a1f" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1a17" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to the content
        </a>
        <GlyphSprite />
        <Header />
        {children}
        <Footer />
        <script dangerouslySetInnerHTML={{ __html: spotsScript }} />
      </body>
    </html>
  );
}
