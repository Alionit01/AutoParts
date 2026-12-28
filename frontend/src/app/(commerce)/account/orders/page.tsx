import type { Metadata } from "next";
import Link from "next/link";
import { formatPkr } from "@/features/catalog/filters";
import {
  CommerceError,
  CommercePage,
  OrderDate,
  OrderStatusLabel,
} from "@/features/commerce/presentation";
import { getOrders, signInFor } from "@/features/commerce/server";

export const metadata: Metadata = { title: "Order history | AutoParts" };

export default async function OrdersPage() {
  const result = await getOrders();
  if (result.status === "signed-out") signInFor("/account/orders");

  return (
    <CommercePage
      title="Order history"
      back={{ href: "/account", label: "Back to account" }}
    >
      {result.status !== "ok" ? (
        <CommerceError message="Your order history is temporarily unavailable." />
      ) : !result.data.length ? (
        <div className="commerce-message">
          <p>You haven’t placed any orders yet.</p>
          <Link href="/products" className="catalog-button">
            Browse parts
          </Link>
        </div>
      ) : (
        <ul className="order-history" aria-label="Orders" role="list">
          {result.data.map((order) => (
            <li key={order.id}>
              <div>
                <Link
                  href={`/account/orders/${order.id}`}
                  className="text-link"
                >
                  Order #{order.id}
                </Link>
                <p className="commerce-muted">
                  <OrderDate date={order.created_at} />
                </p>
              </div>
              <OrderStatusLabel status={order.status} />
              <strong>{formatPkr(order.total)}</strong>
            </li>
          ))}
        </ul>
      )}
    </CommercePage>
  );
}
