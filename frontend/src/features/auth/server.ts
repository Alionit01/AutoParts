import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { apiRequest, responseJson } from "@/lib/api-server";
import { isAuthUser, type AuthUser } from "./contracts";

export const sessionCookie = "autoparts_session";

export async function readToken() {
  return (await cookies()).get(sessionCookie)?.value;
}

type Viewer =
  | { status: "authenticated"; user: AuthUser }
  | { status: "signed-out" | "forbidden" | "unavailable" };

export const getViewer = cache(
  async (scope: "account" | "admin" = "account"): Promise<Viewer> => {
    const token = await readToken();
    if (!token) return { status: "signed-out" };

    const response = await apiRequest(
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
