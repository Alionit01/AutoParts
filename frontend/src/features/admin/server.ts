import "server-only";

import { notFound, redirect } from "next/navigation";
import { readToken } from "@/features/auth/server";
import { apiRequest, responseJson } from "@/lib/api-server";
import { orderStatuses, type Section } from "./contracts";

export type SearchParams = Record<string, string | string[] | undefined>;

export function listQuery(section: Section, input: SearchParams) {
  const query = new URLSearchParams();
  if (
    typeof input.page === "string" &&
    /^[1-9]\d{0,5}$/.test(input.page) &&
    Number(input.page) <= 100000
  ) {
    query.set("page", input.page);
  }
  if (section === "orders") {
    const status = orderStatuses.find((value) => value === input.status);
    if (status) query.set("status", status);
    if (
      typeof input.order_id === "string" &&
      /^[1-9]\d{0,9}$/.test(input.order_id) &&
      Number(input.order_id) <= 2147483647
    )
      query.set("order_id", input.order_id);
  } else if (typeof input.q === "string" && input.q.trim()) {
    query.set("q", input.q.trim().slice(0, 100));
  }
  return query;
}

export async function adminGet<T>(path: string): Promise<T | null> {
  const token = await readToken();
  if (!token) redirect("/login");
  const response = await apiRequest(`admin/${path}`, { token });
  if (response?.status === 401) redirect("/login");
  if (response?.status === 404) notFound();
  // Each API resource checks the current role independently of the admin layout.
  return response?.ok ? ((await responseJson(response)) as T | null) : null;
}
