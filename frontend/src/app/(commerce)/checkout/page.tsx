import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/features/commerce/checkout-form";
import {
  CommerceError,
  CommercePage,
  EmptyCart,
} from "@/features/commerce/presentation";
import { getCart, signInFor } from "@/features/commerce/server";

export const metadata: Metadata = { title: "Checkout | AutoParts" };

export default async function CheckoutPage() {
  const result = await getCart();
  if (result.status === "signed-out") signInFor("/checkout");

  return (
    <CommercePage
      title="Checkout"
      back={{ href: "/cart", label: "Back to cart" }}
    >
      {result.status !== "ok" ? (
        <CommerceError message="Checkout is temporarily unavailable." />
      ) : !result.data.items.length ? (
        <EmptyCart />
      ) : !result.data.can_checkout ? (
        <div className="commerce-message">
          <p role="alert">
            Update or remove unavailable items in your cart to continue.
          </p>
          <Link href="/cart" className="catalog-button">
            Review cart
          </Link>
        </div>
      ) : (
        <CheckoutForm cart={result.data} checkoutKey={randomUUID()} />
      )}
    </CommercePage>
  );
}
