import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

import { getViewer } from "@/features/auth/server";

export async function SiteHeader() {
  const viewer = await getViewer();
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
              <Link href="/">Overview</Link>
            </li>
            <li>
              <Link href="/#fitment">Vehicle fitment</Link>
            </li>
            <li>
              <Link href="/#api-status">API status</Link>
            </li>
            <li>
              {viewer.status === "authenticated" ? (
                <Link href="/account">Account</Link>
              ) : (
                <Link href="/login">Sign in</Link>
              )}
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
