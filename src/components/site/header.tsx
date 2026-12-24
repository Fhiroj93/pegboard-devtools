import Link from "next/link";
import { site } from "@/config/site";
import { HeaderWords } from "./header-words";
import { LightCord } from "./light-cord";
import { SearchButton } from "./search-button";
import "./header.css";

/** Painted straight onto the board, so there is no bar. */
export function Header() {
  return (
    <header className="site-header">
      <HeaderWords>
        <Link href="/" className="wordmark" aria-label={`${site.name}, back to the board`} data-clear="">
          {site.name}
        </Link>
        <nav aria-label="Site">
          <SearchButton />
          <a href={site.repo} data-clear="">
            GitHub
          </a>
        </nav>
      </HeaderWords>
      <LightCord />
    </header>
  );
}
