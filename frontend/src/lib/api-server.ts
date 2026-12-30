import "server-only";

import { apiInternalUrl } from "./api";

export async function apiRequest(
  path: string,
  init: {
    method?: "POST" | "PUT" | "PATCH" | "DELETE";
    token?: string;
    body?: Record<string, string | number | boolean | null>;
  } = {},
): Promise<Response | null> {
  const headers = new Headers();
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  if (init.body) headers.set("Content-Type", "application/json");

  try {
    return await fetch(apiInternalUrl(`/api/v1/${path}`), {
      method: init.method ?? "GET",
      headers,
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return null;
  }
}

export async function responseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
