import Link from "next/link";
import { site } from "@/config/site";
import { LightCord } from "./light-cord";
import { SearchButton } from "./search-button";
import "./header.css";

/** Painted straight onto the board, so there is no bar. */
export function Header() {
  return (
    <header className="site-header">
      <Link href="/" className="wordmark" aria-label={`${site.name}, back to the board`}>
        {site.name}
      </Link>
      <nav aria-label="Site">
        <SearchButton />
        <a href={site.repo}>GitHub</a>
      </nav>
      <LightCord />
    </header>
  );
}
