import { formatPkr } from "@/features/catalog/filters";
import type { Order } from "./contracts";

export function OrderReceipt({ order }: { order: Order }) {
  return (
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
      <section className="commerce-summary" aria-labelledby="order-delivery">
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
  );
}
