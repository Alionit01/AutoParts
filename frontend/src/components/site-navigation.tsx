"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { catalogHref } from "@/features/catalog/filters";
import { Drawer } from "./drawer";
import { Wordmark } from "./wordmark";

export function SiteNavigation({
  signedIn,
  cartCount,
}: {
  signedIn: boolean;
  cartCount: number | null;
}) {
  const path = usePathname();
  const current = useSearchParams();
  const vehicle = current.get("vehicle_id") || undefined;
  const home = catalogHref("/", { vehicle_id: vehicle });
  const links = [
    {
      label: "All parts",
      href: catalogHref("/products", { vehicle_id: vehicle }),
      active: path === "/products",
    },
    {
      label: "Categories",
      href: `${home}#categories`,
      active: path.startsWith("/categories/"),
    },
    {
      label: signedIn ? "Account" : "Sign in",
      href: signedIn ? "/account" : "/login",
      active: path === (signedIn ? "/account" : "/login"),
    },
  ];

  function cartLink() {
    return (
      <Link
        className="nav-cart-link"
        href="/cart"
        aria-current={path === "/cart" ? "page" : undefined}
      >
        Cart
        {cartCount !== null && <span aria-live="polite"> ({cartCount})</span>}
      </Link>
    );
  }

  function navigation(showCart: boolean) {
    return (
      <nav aria-label="Main navigation">
        <ul className="main-nav" role="list">
          {links.map(({ href, label, active }) => (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={(event) =>
                  event.currentTarget.closest("dialog")?.close()
                }
              >
                {label}
              </Link>
            </li>
          ))}
          {showCart && <li>{cartLink()}</li>}
        </ul>
      </nav>
    );
  }

  return (
    <div className="layout-shell header-inner">
      <Wordmark href={home} />
      <div className="desktop-navigation">{navigation(true)}</div>
      <div className="mobile-navigation">
        <nav aria-label="Cart" className="main-nav">
          {cartLink()}
        </nav>
        <Drawer label="Menu" title="Menu">
          {navigation(false)}
        </Drawer>
      </div>
    </div>
  );
}
