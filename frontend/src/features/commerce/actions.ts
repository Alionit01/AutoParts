"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { shoppingReturnPath } from "@/features/auth/return-path";
import { readToken } from "@/features/auth/server";
import { apiRequest, responseJson } from "@/lib/api-server";
import { signInFor } from "./server";
import type {
  ActionState,
  Cart,
  CheckoutState,
  DeliveryField,
} from "./contracts";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

async function detail(response: Response | null) {
  const body = response && (await responseJson(response));
  return body && typeof body === "object" && "detail" in body
    ? body.detail
    : null;
}

export async function changeCart(
  operation: "add" | "update" | "remove",
  productId: number,
  path: string,
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const returnTo = shoppingReturnPath(path) ?? "/cart";
  const token = await readToken();
  if (!token) signInFor(returnTo);
  if (!Number.isInteger(productId) || productId < 1 || productId > 2147483647) {
    return { message: "Choose a part from the catalog." };
  }
  if (operation !== "add" && operation !== "update" && operation !== "remove") {
    return { message: "Choose a cart action and try again." };
  }
  const quantity = operation === "add" ? 1 : Number(field(form, "quantity"));
  if (
    operation === "update" &&
    (!Number.isInteger(quantity) || quantity < 1 || quantity > 99)
  ) {
    return { message: "Enter a whole quantity from 1 to 99." };
  }
  const response =
    operation === "add"
      ? await apiRequest("cart/items", {
          token,
          method: "POST",
          body: { product_id: productId, quantity },
        })
      : await apiRequest(`cart/items/${productId}`, {
          token,
          method: operation === "remove" ? "DELETE" : "PATCH",
          body: operation === "update" ? { quantity } : undefined,
        });
  if (response?.status === 401) signInFor(returnTo);
  if (!response?.ok) {
    const problem = await detail(response);
    return {
      message:
        typeof problem === "string"
          ? problem
          : "The cart could not be updated. Try again.",
    };
  }
  revalidatePath("/", "layout");
  return { success: true };
}

const deliveryErrors: Record<DeliveryField, string> = {
  recipient_name: "Enter the recipient’s name (up to 100 characters).",
  phone: "Enter a Pakistani phone number or include an international code.",
  address: "Enter a street address with 5 to 300 characters.",
  city: "Enter a city (up to 100 characters).",
};

export async function placeOrder(
  previous: CheckoutState,
  form: FormData,
): Promise<CheckoutState> {
  const token = await readToken();
  if (!token) signInFor("/checkout");
  const response = await apiRequest("checkout", {
    token,
    method: "POST",
    body: {
      recipient_name: field(form, "recipient_name"),
      phone: field(form, "phone"),
      address: field(form, "address"),
      city: field(form, "city"),
      idempotency_key: field(form, "idempotency_key"),
      quote_version: field(form, "quote_version"),
    },
  });
  if (response?.status === 401) signInFor("/checkout");
  if (response?.status === 422) {
    const problem = await detail(response);
    const errors: CheckoutState["errors"] = {};
    if (Array.isArray(problem)) {
      for (const issue of problem as unknown[]) {
        if (
          !issue ||
          typeof issue !== "object" ||
          !("loc" in issue) ||
          !Array.isArray(issue.loc)
        )
          continue;
        const [, name] = issue.loc;
        if (typeof name === "string" && Object.hasOwn(deliveryErrors, name)) {
          const field = name as DeliveryField;
          errors[field] = deliveryErrors[field];
        }
      }
    }
    return {
      review: previous.review,
      errors,
      message: "Check the delivery details and try again.",
    };
  }
  if (response?.status === 409) {
    const problem = await detail(response);
    if (problem && typeof problem === "object" && "code" in problem) {
      if (problem.code === "key_reused") {
        return {
          review: previous.review,
          message:
            "This submission was already used. Check your order history before trying again.",
          keyReused: true,
        };
      }
      if (
        "cart" in problem &&
        problem.cart &&
        "message" in problem &&
        typeof problem.message === "string"
      ) {
        revalidatePath("/", "layout");
        return {
          message: problem.message,
          review: { cart: problem.cart as Cart, key: randomUUID() },
        };
      }
    }
  }
  if (response?.ok) {
    const order = await responseJson(response);
    if (
      order &&
      typeof order === "object" &&
      "id" in order &&
      typeof order.id === "number"
    ) {
      revalidatePath("/", "layout");
      redirect(`/account/orders/${order.id}/confirmation`);
    }
  }
  return {
    review: previous.review,
    message:
      "We could not confirm the order. Retry with the same delivery details.",
  };
}

export async function cancelOrder(orderId: number): Promise<ActionState> {
  if (!Number.isInteger(orderId) || orderId < 1 || orderId > 2147483647) {
    return { message: "Choose an order from your history." };
  }
  const next = `/account/orders/${orderId}`;
  const token = await readToken();
  if (!token) signInFor(next);
  const response = await apiRequest(`orders/${orderId}/cancel`, {
    token,
    method: "POST",
  });
  if (response?.status === 401) signInFor(next);
  if (!response?.ok) {
    if (response?.status === 409) revalidatePath("/", "layout");
    const problem = await detail(response);
    return {
      message:
        typeof problem === "string"
          ? problem
          : "The order could not be cancelled. Try again.",
    };
  }
  revalidatePath("/", "layout");
  return { success: true };
}
