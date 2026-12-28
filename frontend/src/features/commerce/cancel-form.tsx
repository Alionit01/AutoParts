"use client";

import { useActionState, useState } from "react";
import { cancelOrder } from "./actions";
import type { ActionState } from "./contracts";

const initial: ActionState = {};

export function CancelOrderForm({ orderId }: { orderId: number }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(
    cancelOrder.bind(null, orderId),
    initial,
  );

  return (
    <div className="order-cancel">
      {confirming ? (
        <form action={action}>
          <p>Cancel this pending order?</p>
          <div className="commerce-actions">
            <button
              type="submit"
              className="commerce-secondary commerce-danger"
              disabled={pending}
              autoFocus
            >
              {pending ? "Cancelling…" : "Confirm cancellation"}
            </button>
            <button
              type="button"
              className="text-link"
              onClick={() => setConfirming(false)}
              disabled={pending}
            >
              Keep order
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="commerce-secondary commerce-danger"
          onClick={() => setConfirming(true)}
        >
          Cancel order
        </button>
      )}
      {state.message && (
        <p role="alert" className="account-error">
          {state.message}
        </p>
      )}
    </div>
  );
}
