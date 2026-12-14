export type ApiHealth = "ready" | "database-unavailable" | "api-unavailable";

export function apiDocsUrl(): string {
  return new URL("/docs", process.env.API_PUBLIC_URL ?? "http://localhost:8000")
    .href;
}

export function apiInternalUrl(
  path: string,
  baseUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000",
): URL {
  return new URL(path, baseUrl);
}

export async function getApiHealth(baseUrl?: string): Promise<ApiHealth> {
  try {
    const response = await fetch(apiInternalUrl("/api/v1/health", baseUrl), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok && response.status !== 503) {
      return "api-unavailable";
    }

    const health: unknown = await response.json();

    if (typeof health !== "object" || health === null) {
      return "api-unavailable";
    }

    if ("status" in health && "database" in health) {
      if (response.ok && health.status === "ok" && health.database === "ok") {
        return "ready";
      }

      if (
        response.status === 503 &&
        health.status === "unavailable" &&
        health.database === "unavailable"
      ) {
        return "database-unavailable";
      }
    }
  } catch {
    return "api-unavailable";
  }

  return "api-unavailable";
}
