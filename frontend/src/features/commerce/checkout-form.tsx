"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { placeOrder } from "./actions";
import type { Cart, CheckoutState, DeliveryField } from "./contracts";
import { CartSummary } from "./presentation";

const initial: CheckoutState = {};
const fields: {
  name: DeliveryField;
  label: string;
  autoComplete: string;
  maxLength: number;
  type?: string;
  minLength?: number;
}[] = [
  {
    name: "recipient_name",
    label: "Recipient name",
    autoComplete: "shipping name",
    maxLength: 100,
  },
  {
    name: "phone",
    label: "Phone number",
    autoComplete: "shipping tel",
    maxLength: 40,
    type: "tel",
  },
  {
    name: "address",
    label: "Street address",
    autoComplete: "shipping address-line1",
    maxLength: 300,
    minLength: 5,
  },
  {
    name: "city",
    label: "City",
    autoComplete: "shipping address-level2",
    maxLength: 100,
  },
];

export function CheckoutForm({
  cart,
  checkoutKey,
}: {
  cart: Cart;
  checkoutKey: string;
}) {
  const [state, action, pending] = useActionState(placeOrder, initial);
  const [values, setValues] = useState<Record<DeliveryField, string>>({
    recipient_name: "",
    phone: "",
    address: "",
    city: "",
  });
  const quoted = state.review?.cart ?? cart;

  return (
    <form action={action} className="commerce-columns">
      <input
        type="hidden"
        name="idempotency_key"
        value={state.review?.key ?? checkoutKey}
      />
      <input type="hidden" name="quote_version" value={quoted.quote_version} />
      <section className="commerce-panel" aria-labelledby="delivery-title">
        <h2 id="delivery-title">Delivery details</h2>
        <div className="account-form">
          {fields.map(({ name, label, ...input }) => {
            const error = state.errors?.[name];
            return (
              <div className="account-field" key={name}>
                <label htmlFor={name}>{label}</label>
                <input
                  {...input}
                  name={name}
                  id={name}
                  required
                  value={values[name]}
                  onChange={(event) =>
                    setValues({ ...values, [name]: event.target.value })
                  }
                  aria-invalid={!!error}
                  aria-describedby={error ? `${name}-error` : undefined}
                  readOnly={pending}
                />
                {error && (
                  <p id={`${name}-error`} className="account-error">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <CartSummary cart={quoted} showLines>
        <p className="checkout-payment">Simulated cash on delivery</p>
        {state.message && (
          <p className="account-error checkout-feedback" role="alert">
            {state.message}
          </p>
        )}
        {state.keyReused ? (
          <Link className="text-link" href="/account/orders">
            View order history
          </Link>
        ) : quoted.can_checkout ? (
          <button
            type="submit"
            className="catalog-button commerce-primary"
            disabled={pending}
          >
            {pending ? "Placing demo order…" : "Place demo order"}
          </button>
        ) : (
          <Link className="catalog-button commerce-primary" href="/cart">
            Review cart
          </Link>
        )}
      </CartSummary>
    </form>
  );
}
