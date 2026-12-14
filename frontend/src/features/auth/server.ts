import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { apiInternalUrl } from "@/lib/api";
import { isAuthUser, type AuthUser } from "./contracts";

export const sessionCookie = "autoparts_session";

export async function readToken() {
  return (await cookies()).get(sessionCookie)?.value;
}

export async function authRequest(
  path:
    | "auth/register"
    | "auth/login"
    | "auth/me"
    | "auth/logout"
    | "admin/access",
  init: {
    method?: "POST" | "PATCH";
    token?: string;
    body?: Record<string, string>;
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

type Viewer =
  | { status: "authenticated"; user: AuthUser }
  | { status: "signed-out" | "forbidden" | "unavailable" };

export const getViewer = cache(
  async (scope: "account" | "admin" = "account"): Promise<Viewer> => {
    const token = await readToken();
    if (!token) return { status: "signed-out" };

    const response = await authRequest(
      scope === "admin" ? "admin/access" : "auth/me",
      { token },
    );
    if (response?.status === 401) return { status: "signed-out" };
    if (response?.status === 403) return { status: "forbidden" };
    if (response?.ok) {
      const user = await responseJson(response);
      if (isAuthUser(user)) return { status: "authenticated", user };
    }
    return { status: "unavailable" };
  },
);
