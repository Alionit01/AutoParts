"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readToken } from "@/features/auth/server";
import { apiRequest, responseJson } from "@/lib/api-server";
import {
  orderStatuses,
  validId,
  type FormState,
  type Resource,
} from "./contracts";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function integer(form: FormData, name: string): number | string {
  const value = field(form, name);
  return /^\d{1,10}$/.test(value) ? Number(value) : value;
}

async function adminMutation(
  path: string,
  init: NonNullable<Parameters<typeof apiRequest>[1]>,
  success: string,
  destination?: string,
  refreshConflict = false,
): Promise<FormState> {
  const token = await readToken();
  if (!token) redirect("/login");
  const response = await apiRequest(`admin/${path}`, { ...init, token });
  if (response?.status === 401) redirect("/login");
  if (response?.status === 403)
    return { message: "Administrator access is required." };
  if (response?.ok) {
    const data = response.status === 204 ? null : await responseJson(response);
    revalidatePath("/", "layout");
    if (destination) {
      if (
        init.method === "POST" &&
        data &&
        typeof data === "object" &&
        "id" in data &&
        typeof data.id === "number"
      )
        redirect(`${destination}/${data.id}`);
      redirect(destination);
    }
    return { success };
  }
  if (response) {
    if (refreshConflict && response.status === 409)
      revalidatePath("/", "layout");
    const problem = await responseJson(response);
    if (problem && typeof problem === "object" && "detail" in problem) {
      const { detail } = problem;
      if (typeof detail === "string") return { message: detail };
      if (Array.isArray(detail)) {
        const errors = Object.fromEntries(
          (detail as unknown[]).flatMap((issue) => {
            if (
              !issue ||
              typeof issue !== "object" ||
              !("loc" in issue) ||
              !Array.isArray(issue.loc) ||
              !("msg" in issue) ||
              typeof issue.msg !== "string" ||
              typeof issue.loc[1] !== "string"
            )
              return [];
            return [[issue.loc[1], issue.msg.replace(/^Value error, /, "")]];
          }),
        );
        return {
          message: "Check the highlighted fields and try again.",
          errors,
        };
      }
    }
  }
  return { message: "The changes could not be saved. Try again." };
}

export async function saveResource(
  resource: Resource,
  id: string | null,
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  if (id !== null && !validId(id)) return { message: "Select a valid record." };
  let body: NonNullable<NonNullable<Parameters<typeof apiRequest>[1]>["body"]>;
  switch (resource) {
    case "products":
      body = {
        category_id: integer(form, "category_id"),
        sku: field(form, "sku"),
        name: field(form, "name"),
        brand: field(form, "brand"),
        description: field(form, "description"),
        price: field(form, "price"),
        image_url: field(form, "image_url") || null,
      };
      if (id === null) body.stock = integer(form, "stock");
      break;
    case "categories":
      body = { name: field(form, "name") };
      break;
    case "vehicles":
      body = {
        make: field(form, "make"),
        model: field(form, "model"),
        year: integer(form, "year"),
        variant: field(form, "variant"),
      };
      break;
    default:
      return { message: "Select a valid record type." };
  }
  return adminMutation(
    id === null ? resource : `${resource}/${id}`,
    {
      method: id === null ? "POST" : "PUT",
      body,
    },
    "Changes saved.",
    id === null ? `/admin/${resource}` : undefined,
  );
}

export async function changeAvailability(
  resource: "products" | "categories",
  id: string,
  active: boolean,
): Promise<FormState> {
  if (!validId(id) || (resource !== "products" && resource !== "categories")) {
    return { message: "Select a valid record." };
  }
  return adminMutation(
    `${resource}/${id}/availability`,
    { method: "PATCH", body: { is_active: active } },
    active ? "Activated." : "Deactivated.",
  );
}

export async function saveStock(
  id: string,
  expected: number,
  _state: FormState,
  form: FormData,
) {
  if (!validId(id)) return { message: "Select a valid product." };
  return adminMutation(
    `products/${id}/stock`,
    {
      method: "PATCH",
      body: { expected_stock: expected, stock: integer(form, "stock") },
    },
    "Stock updated.",
    undefined,
    true,
  );
}

export async function addFitment(
  id: string,
  _state: FormState,
  form: FormData,
) {
  if (!validId(id)) return { message: "Select a valid product." };
  return adminMutation(
    `products/${id}/fitments`,
    { method: "POST", body: { vehicle_id: integer(form, "vehicle_id") } },
    "Fitment added.",
  );
}

export async function removeFitment(id: string, vehicle: string) {
  if (!validId(id) || !validId(vehicle))
    return { message: "Select a valid fitment." };
  return adminMutation(
    `products/${id}/fitments/${vehicle}`,
    { method: "DELETE" },
    "Fitment removed.",
  );
}

export async function removeVehicle(id: string) {
  if (!validId(id)) return { message: "Select a valid vehicle." };
  return adminMutation(
    `vehicles/${id}`,
    { method: "DELETE" },
    "Vehicle deleted.",
    "/admin/vehicles",
  );
}

export async function changeStatus(id: string, status: string) {
  if (!validId(id) || !orderStatuses.some((value) => value === status))
    return { message: "Select a valid order action." };
  return adminMutation(
    `orders/${id}/status`,
    { method: "PATCH", body: { status } },
    "Order status updated.",
    undefined,
    true,
  );
}
