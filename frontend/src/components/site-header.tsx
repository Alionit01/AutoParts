import { Suspense } from "react";
import { getViewer } from "@/features/auth/server";
import { getCart } from "@/features/commerce/server";
import { SiteNavigation } from "./site-navigation";
import { Wordmark } from "./wordmark";

export async function SiteHeader() {
  const [viewer, cart] = await Promise.all([getViewer(), getCart()]);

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
        <SiteNavigation
          signedIn={viewer.status === "authenticated"}
          cartCount={cart.status === "ok" ? cart.data.unit_count : null}
        />
      </Suspense>
    </header>
  );
}
