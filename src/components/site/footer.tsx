import Link from "next/link";
import { site } from "@/config/site";
import { groups, isPlanned, tools, toolsIn, type Group } from "@/lib/tools/registry";
import { KeyRack } from "./key-rack";
import "./footer.css";

/** The steel rail at the foot of the board: keys on hooks, every tool by name, and who made this. */
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <h2>Made by {site.author.name}</h2>
        <p>
          Fhiroj teaches beginners to code at {site.author.brand}. Say hello, or take a free course.
        </p>
        <KeyRack />
      </div>
      <nav aria-label="All tools" className="footer-tools">
        {(Object.keys(groups) as Group[]).map((group) => {
          const built = toolsIn(group).filter((id) => !isPlanned(id));
          return built.length ? (
            <div key={group}>
              <h3>{groups[group]}</h3>
              <ul>
                {built.map((id) => (
                  <li key={id}>
                    <Link href={`/${id}`} prefetch={false}>
                      {tools[id].name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        })}
      </nav>
      <ul className="footer-end">
        <li>Free and open source</li>
        <li>
          <a href={`${site.repo}/blob/main/LICENSE`}>MIT licence</a>
        </li>
        <li>
          <a href={site.repo}>Source code</a>
        </li>
        <li>
          <a href={`${site.repo}/issues`}>Report a problem</a>
        </li>
        <li>
          <Link href="/privacy">Privacy</Link>
        </li>
      </ul>
    </footer>
  );
}
