import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { authPath } from "@/features/auth/return-path";
import { readToken } from "@/features/auth/server";
import { apiRequest, responseJson } from "@/lib/api-server";
import type { Cart, Order, OrderSummary } from "./contracts";

type Result<T> =
  | { status: "ok"; data: T }
  | { status: "signed-out" | "missing" | "unavailable" };

async function get<T>(path: string): Promise<Result<T>> {
  const token = await readToken();
  if (!token) return { status: "signed-out" };
  const response = await apiRequest(path, { token });
  if (response?.status === 401) return { status: "signed-out" };
  if (response?.status === 404) return { status: "missing" };
  if (response?.ok) {
    const data = await responseJson(response);
    if (data !== null) return { status: "ok", data: data as T };
  }
  return { status: "unavailable" };
}

export const getCart = cache(() => get<Cart>("cart"));
export const getOrders = () => get<OrderSummary[]>("orders");
export const getOrder = (id: string) =>
  get<Order>(`orders/${encodeURIComponent(id)}`);

export function signInFor(path: string): never {
  redirect(authPath("login", path));
}
