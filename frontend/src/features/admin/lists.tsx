import Link from "next/link";
import { Fragment } from "react";
import type { Vehicle } from "@/features/catalog/contracts";
import { formatPkr } from "@/features/catalog/filters";
import { OrderDate, OrderStatusLabel } from "@/features/commerce/presentation";
import {
  orderStatuses,
  sectionLabels,
  type AdminOrder,
  type AdminProduct,
  type CategoryRow,
  type Page,
  type Section,
} from "./contracts";
import {
  AdminError,
  AdminHeading,
  AdminPagination,
  AdminTable,
  Visibility,
} from "./presentation";
import { adminGet, listQuery, type SearchParams } from "./server";

const createLabels = {
  products: "Add product",
  categories: "Add category",
  vehicles: "Add vehicle",
};

function Search({
  section,
  query,
}: {
  section: "products" | "vehicles";
  query: URLSearchParams;
}) {
  return (
    <form action={`/admin/${section}`} className="admin-filters" role="search">
      <div className="account-field">
        <label htmlFor="admin-search">Search {section}</label>
        <input
          id="admin-search"
          name="q"
          type="search"
          defaultValue={query.get("q") ?? ""}
          maxLength={100}
          placeholder={
            section === "products"
              ? "Name, brand or SKU"
              : "Make, model, year or variant"
          }
        />
      </div>
      <button className="catalog-button" type="submit">
        Search
      </button>
      {query.has("q") && (
        <Link className="text-link" href={`/admin/${section}`}>
          Clear search
        </Link>
      )}
    </form>
  );
}

function OrderFilter({ query }: { query: URLSearchParams }) {
  return (
    <form action="/admin/orders" className="admin-filters">
      <div className="account-field">
        <label htmlFor="order-status-filter">Status</label>
        <select
          id="order-status-filter"
          name="status"
          defaultValue={query.get("status") ?? ""}
        >
          <option value="">All statuses</option>
          {orderStatuses.map((status) => (
            <option value={status} key={status}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>
      </div>
      <div className="account-field">
        <label htmlFor="order-number">Order number</label>
        <input
          id="order-number"
          name="order_id"
          type="number"
          min={1}
          max={2147483647}
          defaultValue={query.get("order_id") ?? ""}
        />
      </div>
      <button className="catalog-button" type="submit">
        Apply filters
      </button>
      {(query.has("status") || query.has("order_id")) && (
        <Link className="text-link" href="/admin/orders">
          Clear filters
        </Link>
      )}
    </form>
  );
}

async function Products({ query }: { query: URLSearchParams }) {
  const data = await adminGet<Page<AdminProduct>>(`products?${query}`);
  return (
    <>
      <Search section="products" query={query} />
      {data ? (
        <>
          <AdminTable
            label="Products"
            columns={["Product", "Stock and price", "Visibility"]}
            empty="No products match. Try another search or add a product."
            rows={data.items.map((product) => ({
              id: product.id,
              cells: [
                <Fragment key="product">
                  <Link
                    className="text-link"
                    href={`/admin/products/${product.id}`}
                  >
                    {product.name}
                  </Link>
                  <p className="commerce-muted">
                    {product.sku} · {product.brand}
                  </p>
                </Fragment>,
                <Fragment key="stock-price">
                  <p>{product.stock} in stock</p>
                  <p>{formatPkr(product.price)}</p>
                </Fragment>,
                <Fragment key="visibility">
                  <Visibility active={product.is_active} />
                  <p className="commerce-muted">
                    {product.category.name}
                    {!product.category.is_active && " (inactive)"}
                  </p>
                </Fragment>,
              ],
            }))}
          />
          <AdminPagination data={data} path="/admin/products" query={query} />
        </>
      ) : (
        <AdminError />
      )}
    </>
  );
}

async function Categories() {
  const data = await adminGet<CategoryRow[]>("categories");
  if (!data) return <AdminError />;
  return (
    <AdminTable
      label="Categories"
      columns={["Category", "Products", "Visibility"]}
      empty="No categories yet. Add a category to organize products."
      rows={data.map((category) => ({
        id: category.id,
        cells: [
          <Link
            key="category"
            className="text-link"
            href={`/admin/categories/${category.id}`}
          >
            {category.name}
          </Link>,
          category.product_count,
          <Visibility key="visibility" active={category.is_active} />,
        ],
      }))}
    />
  );
}

async function Vehicles({ query }: { query: URLSearchParams }) {
  const data = await adminGet<Page<Vehicle>>(`vehicles?${query}`);
  return (
    <>
      <Search section="vehicles" query={query} />
      {data ? (
        <>
          <AdminTable
            label="Vehicles"
            columns={["Make and model", "Year", "Variant"]}
            empty="No vehicles match. Try another search or add a vehicle."
            rows={data.items.map((vehicle) => ({
              id: vehicle.id,
              cells: [
                <Link
                  key="vehicle"
                  className="text-link"
                  href={`/admin/vehicles/${vehicle.id}`}
                  aria-label={`Edit ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.variant}`}
                >
                  {vehicle.make} {vehicle.model}
                </Link>,
                vehicle.year,
                vehicle.variant,
              ],
            }))}
          />
          <AdminPagination data={data} path="/admin/vehicles" query={query} />
        </>
      ) : (
        <AdminError />
      )}
    </>
  );
}

async function Orders({ query }: { query: URLSearchParams }) {
  const data = await adminGet<Page<AdminOrder>>(`orders?${query}`);
  return (
    <>
      <OrderFilter query={query} />
      {data ? (
        <>
          <AdminTable
            label="Orders"
            columns={["Order and customer", "Status", "Total"]}
            empty="No orders match these filters."
            rows={data.items.map((order) => ({
              id: order.id,
              cells: [
                <Fragment key="order">
                  <Link
                    className="text-link"
                    href={`/admin/orders/${order.id}`}
                  >
                    Order #{order.id}
                  </Link>
                  <p>{order.customer_name}</p>
                  <p className="commerce-muted">
                    <OrderDate date={order.created_at} />
                  </p>
                </Fragment>,
                <OrderStatusLabel key="status" status={order.status} />,
                formatPkr(order.total),
              ],
            }))}
          />
          <AdminPagination data={data} path="/admin/orders" query={query} />
        </>
      ) : (
        <AdminError />
      )}
    </>
  );
}

export function AdminList({
  section,
  query,
}: {
  section: Section;
  query: SearchParams;
}) {
  const parsed = listQuery(section, query);
  return (
    <>
      <AdminHeading
        title={sectionLabels[section]}
        action={
          section === "orders"
            ? undefined
            : { href: `/admin/${section}/new`, label: createLabels[section] }
        }
      />
      {section === "products" && <Products query={parsed} />}
      {section === "categories" && <Categories />}
      {section === "vehicles" && <Vehicles query={parsed} />}
      {section === "orders" && <Orders query={parsed} />}
    </>
  );
}
