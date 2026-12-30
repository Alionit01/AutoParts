import Link from "next/link";
import type { Vehicle } from "@/features/catalog/contracts";
import { CatalogImage } from "@/features/catalog/catalog-image";
import { vehicleLabel } from "@/features/catalog/filters";
import type { Order, OrderStatus } from "@/features/commerce/contracts";
import { OrderReceipt } from "@/features/commerce/order-receipt";
import { OrderDate, OrderStatusLabel } from "@/features/commerce/presentation";
import {
  addFitment,
  changeAvailability,
  changeStatus,
  removeFitment,
  removeVehicle,
  saveResource,
  saveStock,
} from "./actions";
import {
  type AdminCategory,
  type AdminProductDetail,
  type CategoryRow,
  type Page,
} from "./contracts";
import { AdminAction, EditorForm, type EditorField } from "./forms";
import {
  AdminError,
  AdminHeading,
  AdminPanel,
  AdminTable,
  Visibility,
} from "./presentation";
import { adminGet } from "./server";

function nameField(initial?: string): EditorField {
  return {
    name: "name",
    label: "Name",
    required: true,
    maxLength: 100,
    initial,
  };
}

function stockField(initial = "0"): EditorField {
  return {
    name: "stock",
    label: "Stock quantity",
    type: "number",
    required: true,
    min: 0,
    max: 2147483647,
    step: "1",
    initial,
  };
}

async function Fitments({
  product,
  search,
}: {
  product: AdminProductDetail;
  search: string;
}) {
  const params = new URLSearchParams({ page_size: "24" });
  if (search) params.set("q", search);
  const result = await adminGet<Page<Vehicle>>(`vehicles?${params}`);
  const assigned = new Set(product.fitments.map((vehicle) => vehicle.id));
  const candidates = result?.items.filter(
    (vehicle) => !assigned.has(vehicle.id),
  );
  const id = String(product.id);
  return (
    <AdminPanel title="Vehicle fitments" id="product-fitments">
      <AdminTable
        label="Assigned vehicle fitments"
        columns={["Vehicle", "Action"]}
        empty="This product has no vehicle fitments."
        rows={product.fitments.map((vehicle) => ({
          id: vehicle.id,
          cells: [
            vehicleLabel(vehicle),
            <AdminAction
              key="remove"
              action={removeFitment.bind(null, id, String(vehicle.id))}
              label="Remove fitment"
            />,
          ],
        }))}
      />
      <form
        action={`/admin/products/${id}#product-fitments`}
        className="admin-filters"
        role="search"
      >
        <div className="account-field">
          <label htmlFor="fitment-search">Find a vehicle</label>
          <input
            id="fitment-search"
            name="vehicle"
            type="search"
            defaultValue={search}
            maxLength={100}
            placeholder="Make, model, year or variant"
          />
        </div>
        <button className="catalog-button" type="submit">
          Find vehicle
        </button>
        {search && (
          <Link
            className="text-link"
            href={`/admin/products/${id}#product-fitments`}
          >
            Clear search
          </Link>
        )}
      </form>
      {result ? (
        <>
          {result.total > result.page_size && (
            <p className="account-hint">
              Showing the first {result.page_size} matches. Narrow your search
              to find another vehicle.
            </p>
          )}
          {candidates?.length ? (
            <EditorForm
              action={addFitment.bind(null, id)}
              fields={[
                {
                  name: "vehicle_id",
                  label: "Vehicle",
                  required: true,
                  options: candidates.map((vehicle) => ({
                    value: String(vehicle.id),
                    label: vehicleLabel(vehicle),
                  })),
                },
              ]}
              submit="Add fitment"
            />
          ) : (
            <p>No unassigned vehicles match this search.</p>
          )}
        </>
      ) : (
        <AdminError />
      )}
    </AdminPanel>
  );
}

export async function ProductEditor({
  id,
  search,
}: {
  id: string | null;
  search: string;
}) {
  const [product, categories] = await Promise.all([
    id ? adminGet<AdminProductDetail>(`products/${id}`) : null,
    adminGet<CategoryRow[]>("categories"),
  ]);
  const title = id ? "Edit product" : "Add product";
  const fields: EditorField[] = [
    {
      name: "sku",
      label: "SKU",
      initial: product?.sku,
      required: true,
      maxLength: 64,
    },
    { ...nameField(product?.name), maxLength: 160 },
    {
      name: "brand",
      label: "Brand",
      initial: product?.brand,
      required: true,
      maxLength: 100,
    },
    {
      name: "category_id",
      label: "Category",
      required: true,
      initial: product ? String(product.category.id) : undefined,
      options: categories?.map((item) => ({
        value: String(item.id),
        label: item.is_active ? item.name : `${item.name} (inactive)`,
      })),
    },
    {
      name: "price",
      label: "Price (PKR)",
      initial: product?.price,
      type: "number",
      required: true,
      min: 0,
      max: 9999999999.99,
      step: "0.01",
    },
    {
      name: "description",
      label: "Description",
      initial: product?.description,
      multiline: true,
      required: true,
      maxLength: 5000,
    },
    {
      name: "image_url",
      label: "Illustration path",
      initial: product?.image_url ?? "",
      hint: "Optional. Enter a WebP path under /catalog/.",
      maxLength: 2048,
    },
  ];
  if (!id) fields.splice(5, 0, stockField());
  return (
    <>
      <AdminHeading
        title={title}
        back={{ href: "/admin/products", label: "Back to products" }}
      />
      {!categories || (id && !product) ? (
        <AdminError />
      ) : !categories.length ? (
        <p>
          Add a{" "}
          <Link className="text-link" href="/admin/categories/new">
            category
          </Link>{" "}
          before creating a product.
        </p>
      ) : (
        <div className="admin-editor">
          <AdminPanel title="Part details" id="part-details">
            {product && <p className="admin-record-name">{product.name}</p>}
            <EditorForm
              action={saveResource.bind(null, "products", id)}
              fields={fields}
              submit={id ? "Save product" : "Create product"}
            />
          </AdminPanel>
          {product && id && (
            <div className="admin-editor-side">
              <AdminPanel
                title="Stock and visibility"
                id="stock-and-visibility"
              >
                <div className="admin-part-meta">
                  <div className="product-image admin-part-image">
                    <CatalogImage
                      source={product.image_url}
                      key={product.image_url}
                      sizes="84px"
                    />
                  </div>
                  <div>
                    <p>
                      <strong>{product.stock} in stock</strong>
                    </p>
                    <p>
                      <Visibility active={product.is_active} />
                    </p>
                    {!product.category.is_active && (
                      <p className="account-error">The category is inactive.</p>
                    )}
                  </div>
                </div>
                <EditorForm
                  action={saveStock.bind(null, id, product.stock)}
                  fields={[stockField(String(product.stock))]}
                  submit="Update stock"
                />
                <AdminAction
                  key={String(product.is_active)}
                  action={changeAvailability.bind(
                    null,
                    "products",
                    id,
                    !product.is_active,
                  )}
                  label={
                    product.is_active
                      ? "Deactivate product"
                      : "Activate product"
                  }
                  confirm={
                    product.is_active
                      ? "Hide this part from the storefront?"
                      : undefined
                  }
                />
              </AdminPanel>
              <Fitments product={product} search={search} />
            </div>
          )}
        </div>
      )}
    </>
  );
}

export async function CategoryEditor({ id }: { id: string | null }) {
  const category = id
    ? await adminGet<AdminCategory>(`categories/${id}`)
    : null;
  return (
    <>
      <AdminHeading
        title={id ? "Edit category" : "Add category"}
        back={{ href: "/admin/categories", label: "Back to categories" }}
      />
      {id && !category ? (
        <AdminError />
      ) : (
        <div className="admin-editor">
          <AdminPanel title="Category details" id="category-details">
            <EditorForm
              action={saveResource.bind(null, "categories", id)}
              fields={[nameField(category?.name)]}
              submit={id ? "Save category" : "Create category"}
            />
          </AdminPanel>
          {id && category && (
            <AdminPanel title="Visibility" id="category-visibility">
              <p>
                <Visibility active={category.is_active} />
              </p>
              <AdminAction
                key={String(category.is_active)}
                action={changeAvailability.bind(
                  null,
                  "categories",
                  id,
                  !category.is_active,
                )}
                label={
                  category.is_active
                    ? "Deactivate category"
                    : "Activate category"
                }
                confirm={
                  category.is_active
                    ? "Hide this category and its products from the storefront?"
                    : undefined
                }
              />
            </AdminPanel>
          )}
        </div>
      )}
    </>
  );
}

export async function VehicleEditor({ id }: { id: string | null }) {
  const vehicle = id ? await adminGet<Vehicle>(`vehicles/${id}`) : null;
  const fields: EditorField[] = [
    {
      name: "make",
      label: "Make",
      required: true,
      initial: vehicle?.make,
      maxLength: 60,
    },
    {
      name: "model",
      label: "Model",
      required: true,
      initial: vehicle?.model,
      maxLength: 60,
    },
    {
      name: "year",
      label: "Year",
      required: true,
      initial: vehicle ? String(vehicle.year) : undefined,
      type: "number",
      min: 1886,
      max: 2100,
      step: "1",
    },
    {
      name: "variant",
      label: "Variant",
      required: true,
      initial: vehicle?.variant,
      maxLength: 100,
    },
  ];
  return (
    <>
      <AdminHeading
        title={id ? "Edit vehicle" : "Add vehicle"}
        back={{ href: "/admin/vehicles", label: "Back to vehicles" }}
      />
      {id && !vehicle ? (
        <AdminError />
      ) : (
        <div className="admin-editor">
          <AdminPanel title="Vehicle details" id="vehicle-details">
            <EditorForm
              fields={fields}
              action={saveResource.bind(null, "vehicles", id)}
              submit={id ? "Save vehicle" : "Create vehicle"}
            />
          </AdminPanel>
          {id && (
            <AdminPanel title="Remove vehicle" id="remove-vehicle">
              <p>Remove product fitments before deleting this vehicle.</p>
              <AdminAction
                action={removeVehicle.bind(null, id)}
                label="Delete vehicle"
                confirm="Permanently delete this vehicle record?"
              />
            </AdminPanel>
          )}
        </div>
      )}
    </>
  );
}

const statusLabels: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirm order",
  shipped: "Mark as shipped",
  delivered: "Mark as delivered",
  cancelled: "Cancel order",
};

export async function OrderEditor({ id }: { id: string }) {
  const order = await adminGet<Order & { allowed_statuses: OrderStatus[] }>(
    `orders/${id}`,
  );
  return (
    <>
      <AdminHeading
        title={`Order #${id}`}
        back={{ href: "/admin/orders", label: "Back to orders" }}
      />
      {order ? (
        <>
          <div className="order-heading">
            <p className="commerce-muted">
              Placed <OrderDate date={order.created_at} />
            </p>
            <p role="status">
              <OrderStatusLabel status={order.status} />
            </p>
          </div>
          <OrderReceipt order={order} />
          <AdminPanel title="Order actions" id="order-actions">
            {order.allowed_statuses.length ? (
              <div className="commerce-actions">
                {order.allowed_statuses.map((status) => (
                  <AdminAction
                    key={status}
                    action={changeStatus.bind(null, id, status)}
                    label={statusLabels[status] ?? status}
                    confirm={
                      status === "cancelled"
                        ? "Cancel this order and return the items to stock?"
                        : undefined
                    }
                  />
                ))}
              </div>
            ) : (
              <p>This order has reached its final status.</p>
            )}
          </AdminPanel>
        </>
      ) : (
        <AdminError />
      )}
    </>
  );
}
