import Link from "next/link";
import { notFound } from "next/navigation";
import { formatPkr } from "@/features/catalog/filters";
import { CancelOrderForm } from "./cancel-form";
import {
  CommerceError,
  CommercePage,
  OrderDate,
  OrderStatusLabel,
} from "./presentation";
import { getOrder, signInFor } from "./server";

export async function CustomerOrderPage({
  id,
  confirmation = false,
}: {
  id: string;
  confirmation?: boolean;
}) {
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const base = `/account/orders/${id}`;
  const result = await getOrder(id);
  if (result.status === "signed-out")
    signInFor(confirmation ? `${base}/confirmation` : base);
  if (result.status === "missing") notFound();

  const order = result.status === "ok" ? result.data : null;
  const title = confirmation && order ? "Demo order placed" : `Order #${id}`;

  return (
    <CommercePage
      title={title}
      back={{ href: "/account/orders", label: "Order history" }}
    >
      {order ? (
        <>
          <div className="order-heading">
            <div>
              {confirmation && <strong>Order #{order.id}</strong>}
              <p className="commerce-muted">
                Placed <OrderDate date={order.created_at} />
              </p>
            </div>
            <p role="status">
              <OrderStatusLabel status={order.status} />
            </p>
          </div>
          <div className="commerce-columns">
            <section className="commerce-panel" aria-labelledby="ordered-parts">
              <h2 id="ordered-parts">Ordered parts</h2>
              <ul className="checkout-lines" role="list">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <div>
                      <p>{item.name}</p>
                      <p className="commerce-muted">{item.sku}</p>
                      <p className="commerce-muted">
                        Qty {item.quantity} × {formatPkr(item.unit_price)}
                      </p>
                    </div>
                    <strong>{formatPkr(item.subtotal)}</strong>
                  </li>
                ))}
              </ul>
              <dl className="commerce-total">
                <dt>Order total</dt>
                <dd>{formatPkr(order.total)}</dd>
              </dl>
              <p className="checkout-payment">Simulated cash on delivery</p>
            </section>
            <section
              className="commerce-summary"
              aria-labelledby="order-delivery"
            >
              <h2 id="order-delivery">Delivery details</h2>
              <dl className="delivery-details">
                {order.recipient_name && (
                  <div>
                    <dt>Recipient</dt>
                    <dd>{order.recipient_name}</dd>
                  </div>
                )}
                {order.phone && (
                  <div>
                    <dt>Phone</dt>
                    <dd>{order.phone}</dd>
                  </div>
                )}
                <div>
                  <dt>Street address</dt>
                  <dd>{order.address}</dd>
                </div>
                {order.city && (
                  <div>
                    <dt>City</dt>
                    <dd>{order.city}</dd>
                  </div>
                )}
              </dl>
            </section>
          </div>
          {confirmation ? (
            <div className="commerce-actions order-cancel">
              <Link className="catalog-button" href={base}>
                View order details
              </Link>
              <Link className="text-link" href="/products">
                Continue shopping
              </Link>
            </div>
          ) : (
            order.status === "pending" && <CancelOrderForm orderId={order.id} />
          )}
        </>
      ) : (
        <CommerceError message="Order details are temporarily unavailable." />
      )}
    </CommercePage>
  );
}
