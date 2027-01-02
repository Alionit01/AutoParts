import "server-only";
import { cache } from "react";
import { apiInternalUrl } from "@/lib/api";
import type {
  Category,
  ProductDetail,
  ProductPage,
  Vehicle,
} from "./contracts";
import { catalogQuery, type CatalogState } from "./filters";

export type CatalogResult<T> =
  | { status: "ok"; data: T }
  | { status: "missing" | "invalid" | "unavailable" };

async function get<T>(path: string): Promise<CatalogResult<T>> {
  try {
    const response = await fetch(apiInternalUrl(`/api/v1${path}`), {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (response.status === 404) return { status: "missing" };
    if (response.status === 422) return { status: "invalid" };
    if (!response.ok) return { status: "unavailable" };
    return { status: "ok", data: (await response.json()) as T };
  } catch {
    return { status: "unavailable" };
  }
}

export const getVehicles = cache(() => get<Vehicle[]>("/vehicles"));
export const getCategories = cache(() => get<Category[]>("/categories"));
export const getBrands = cache(() => get<string[]>("/brands"));
export const getCategory = cache((id: string) =>
  get<Category>(`/categories/${encodeURIComponent(id)}`),
);

export function getProducts(state: CatalogState, pageSize?: number) {
  const params = catalogQuery(state);
  if (pageSize) params.set("page_size", String(pageSize));
  return get<ProductPage>(`/products?${params}`);
}

export function getProduct(id: string, vehicleId?: string) {
  return get<ProductDetail>(
    `/products/${encodeURIComponent(id)}?${catalogQuery({ vehicle_id: vehicleId })}`,
  );
}
