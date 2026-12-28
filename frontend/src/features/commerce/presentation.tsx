import Link from "next/link";
import type { ReactNode } from "react";
import { RetryCatalog } from "@/features/catalog/catalog-controls";
import { formatPkr } from "@/features/catalog/filters";
import type { Cart, OrderStatus } from "./contracts";

export function CommercePage({
  title,
  back,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="layout-shell commerce-page">
      {back && (
        <Link className="text-link commerce-back" href={back.href}>
          {back.label}
        </Link>
      )}
      <h1 className="account-title">{title}</h1>
      {children}
    </div>
  );
}

export function CommerceError({ message }: { message: string }) {
  return (
    <div className="commerce-message">
      <p role="alert">{message}</p>
      <RetryCatalog />
    </div>
  );
}

export function EmptyCart() {
  return (
    <div className="commerce-message">
      <p>Your cart is empty.</p>
      <Link className="catalog-button" href="/products">
        Browse parts
      </Link>
    </div>
  );
}

export function CartSummary({
  cart,
  showLines = false,
  children,
}: {
  cart: Cart;
  showLines?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="commerce-summary" aria-label="Order summary">
      <h2>Order summary</h2>
      {showLines && (
        <ul className="checkout-lines" role="list">
          {cart.items.map((line) => (
            <li key={line.product_id}>
              <div>
                <p>{line.name}</p>
                <p className="commerce-muted">
                  Qty {line.quantity} × {formatPkr(line.unit_price)}
                </p>
                {line.issue && <p className="account-error">{line.issue}</p>}
              </div>
              <strong>{formatPkr(line.subtotal)}</strong>
            </li>
          ))}
        </ul>
      )}
      <dl className="commerce-total">
        <dt>
          Total for {cart.unit_count} {cart.unit_count === 1 ? "item" : "items"}
        </dt>
        <dd>{formatPkr(cart.total)}</dd>
      </dl>
      {children}
    </section>
  );
}

export function OrderStatusLabel({ status }: { status: OrderStatus }) {
  return (
    <span className={`order-status order-status-${status}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

const orderDate = new Intl.DateTimeFormat("en-PK", {
  timeZone: "Asia/Karachi",
  dateStyle: "medium",
});

export function OrderDate({ date }: { date: string }) {
  return <time dateTime={date}>{orderDate.format(new Date(date))}</time>;
}
