import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="layout-shell header-inner">
        <Wordmark />
        <nav aria-label="Main navigation">
          <ul className="main-nav">
            <li>
              <Link href="/" aria-current="page">
                Overview
              </Link>
            </li>
            <li>
              <Link href="/#fitment">Vehicle fitment</Link>
            </li>
            <li>
              <Link href="/#api-status">API status</Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
