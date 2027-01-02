import type { Metadata } from "next";
import Link from "next/link";
import { CatalogImage } from "@/features/catalog/catalog-image";
import { formatPkr } from "@/features/catalog/filters";
import { CartLineControls } from "@/features/commerce/cart-forms";
import {
  CartSummary,
  CommerceError,
  CommercePage,
  EmptyCart,
} from "@/features/commerce/presentation";
import { getCart, signInFor } from "@/features/commerce/server";

export const metadata: Metadata = { title: "Your cart | AutoParts" };

export default async function CartPage() {
  const result = await getCart();
  if (result.status === "signed-out") signInFor("/cart");

  return (
    <CommercePage
      title="Your cart"
      back={{ href: "/products", label: "Continue shopping" }}
    >
      {result.status !== "ok" ? (
        <CommerceError message="Your cart is temporarily unavailable." />
      ) : !result.data.items.length ? (
        <EmptyCart />
      ) : (
        <div className="commerce-columns">
          <ul className="cart-lines" aria-label="Cart items" role="list">
            {result.data.items.map((line) => (
              <li className="cart-line" key={line.product_id}>
                <div className="product-image cart-line-image">
                  <CatalogImage
                    key={line.image_url}
                    source={line.image_url}
                    sizes="112px"
                  />
                </div>
                <div className="cart-line-copy">
                  <h2>
                    {line.available || !line.issue ? (
                      <Link href={`/products/${line.product_id}`}>
                        {line.name}
                      </Link>
                    ) : (
                      line.name
                    )}
                  </h2>
                  <p className="commerce-muted">
                    {line.sku} · {formatPkr(line.unit_price)} each
                  </p>
                  {line.issue && <p className="account-error">{line.issue}</p>}
                  <CartLineControls line={line} />
                </div>
                <strong className="cart-line-subtotal">
                  {formatPkr(line.subtotal)}
                </strong>
              </li>
            ))}
          </ul>
          <CartSummary cart={result.data}>
            {result.data.can_checkout ? (
              <Link
                href="/checkout"
                className="catalog-button commerce-primary"
              >
                Go to checkout
              </Link>
            ) : (
              <p className="account-error">
                Update or remove unavailable items to continue.
              </p>
            )}
          </CartSummary>
        </div>
      )}
    </CommercePage>
  );
}
