"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changeCart } from "./actions";
import type { ActionState, CartLine } from "./contracts";

const initial: ActionState = {};

export function AddToCart({
  productId,
  path,
  available,
}: {
  productId: number;
  path: string;
  available: boolean;
}) {
  const [state, action, pending] = useActionState(
    changeCart.bind(null, "add", productId, path),
    initial,
  );
  return (
    <form action={action} className="product-purchase">
      <button
        type="submit"
        className="catalog-button"
        disabled={!available || pending}
      >
        {pending ? "Adding…" : "Add to cart"}
      </button>
      {state.success && (
        <p role="status">
          Added to cart.{" "}
          <Link href="/cart" className="text-link">
            View cart
          </Link>
        </p>
      )}
      {state.message && (
        <p className="account-error" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function CartLineControls({ line }: { line: CartLine }) {
  const [update, updateAction, updating] = useActionState(
    changeCart.bind(null, "update", line.product_id, "/cart"),
    initial,
  );
  const [remove, removeAction, removing] = useActionState(
    changeCart.bind(null, "remove", line.product_id, "/cart"),
    initial,
  );
  const quantityId = `quantity-${line.product_id}`;
  const pending = updating || removing;

  return (
    <div>
      <div className="cart-line-controls">
        {line.available > 0 ? (
          <form action={updateAction} className="cart-quantity-form">
            <label htmlFor={quantityId} className="sr-only">
              Quantity for {line.name}
            </label>
            <input
              id={quantityId}
              name="quantity"
              key={line.quantity}
              type="number"
              required
              min={1}
              max={Math.min(99, line.available)}
              step={1}
              defaultValue={line.quantity}
              disabled={pending}
            />
            <button
              type="submit"
              className="commerce-secondary"
              disabled={pending}
            >
              {updating ? "Updating…" : "Update"}
            </button>
          </form>
        ) : (
          <span>Qty {line.quantity}</span>
        )}
        <form action={removeAction}>
          <button
            type="submit"
            className="text-link"
            aria-label={`Remove ${line.name}`}
            disabled={pending}
          >
            {removing ? "Removing…" : "Remove"}
          </button>
        </form>
      </div>
      {update.success && (
        <p className="sr-only" role="status">
          Quantity updated.
        </p>
      )}
      {(remove.message || update.message) && (
        <p className="account-error" role="alert">
          {remove.message || update.message}
        </p>
      )}
    </div>
  );
}
