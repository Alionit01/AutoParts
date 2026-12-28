import { Suspense } from "react";
import { getViewer } from "@/features/auth/server";
import { SiteNavigation } from "./site-navigation";
import { Wordmark } from "./wordmark";

export async function SiteHeader() {
  const viewer = await getViewer();

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Suspense
        fallback={
          <div className="layout-shell header-inner">
            <Wordmark />
          </div>
        }
      >
        <SiteNavigation signedIn={viewer.status === "authenticated"} />
      </Suspense>
    </header>
  );
}
