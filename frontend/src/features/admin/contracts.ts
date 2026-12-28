import type { Vehicle } from "@/features/catalog/contracts";
import type { OrderStatus, OrderSummary } from "@/features/commerce/contracts";

export type Section = "products" | "categories" | "vehicles" | "orders";
export type Resource = Exclude<Section, "orders">;
export const sectionLabels: Record<Section, string> = {
  products: "Products",
  categories: "Categories",
  vehicles: "Vehicles",
  orders: "Orders",
};

export type Page<T> = {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
};

export type AdminCategory = { id: number; name: string; is_active: boolean };
export type CategoryRow = AdminCategory & { product_count: number };
export type AdminProduct = {
  id: number;
  sku: string;
  name: string;
  brand: string;
  price: string;
  stock: number;
  image_url: string | null;
  is_active: boolean;
  category: AdminCategory;
};
export type AdminProductDetail = AdminProduct & {
  description: string;
  fitments: Vehicle[];
};
export type AdminOrder = OrderSummary & { customer_name: string };
export const orderStatuses: OrderStatus[] = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

export type FormState = {
  message?: string;
  errors?: Record<string, string>;
  success?: string;
};

export function isSection(value: string): value is Section {
  return Object.hasOwn(sectionLabels, value);
}

export function validId(value: string) {
  return /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647;
}
