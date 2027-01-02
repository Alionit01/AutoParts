import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOrderForm } from "./cancel-form";
import { OrderReceipt } from "./order-receipt";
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
          <OrderReceipt order={order} />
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
