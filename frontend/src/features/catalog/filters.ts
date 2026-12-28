import type { Vehicle } from "./contracts";

const filterKeys = [
  "q",
  "category_id",
  "brand",
  "min_price",
  "max_price",
  "availability",
  "vehicle_id",
  "sort",
  "page",
] as const;

export type CatalogState = Partial<Record<(typeof filterKeys)[number], string>>;
export type SearchParams = Record<string, string | string[] | undefined>;

export function readFilters(params: SearchParams): CatalogState {
  const state: CatalogState = {};
  for (const key of filterKeys) {
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first?.trim()) state[key] = first.trim();
  }
  return state;
}

export function catalogQuery(state: CatalogState) {
  const query = new URLSearchParams();
  for (const key of filterKeys) {
    const value = state[key];
    if (value) query.set(key, value);
  }
  return query;
}

export function catalogHref(path: string, state: CatalogState = {}) {
  const query = catalogQuery(state).toString();
  return query ? `${path}?${query}` : path;
}

export function listingPath(state: CatalogState) {
  if (state.q) return "/search";
  return state.category_id
    ? `/categories/${encodeURIComponent(state.category_id)}`
    : "/products";
}

const pkr = new Intl.NumberFormat("en-PK");

export function formatPkr(price: string) {
  const [rupees, paisa = ""] = price.split(".");
  const fraction = /[1-9]/.test(paisa) ? `.${paisa.padEnd(2, "0")}` : "";
  return `PKR ${pkr.format(BigInt(rupees))}${fraction}`;
}

export function vehicleLabel(vehicle: Vehicle) {
  return `${vehicle.year} ${vehicle.make} ${vehicle.model} · ${vehicle.variant}`;
}
