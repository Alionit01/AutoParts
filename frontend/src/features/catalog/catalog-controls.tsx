"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Drawer } from "@/components/drawer";
import type { Category } from "./contracts";
import { catalogHref, type CatalogState } from "./filters";

const facets = [
  "category_id",
  "brand",
  "min_price",
  "max_price",
  "availability",
] as const;

type Controls = {
  state: CatalogState;
  path: string;
  categories: Category[];
  brands: string[];
  category?: Category;
};

function FilterForm({ state, path, categories, brands, category }: Controls) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const filters = Object.fromEntries(
      facets.map((key) => [key, String(fields.get(key) ?? "")]),
    );
    event.currentTarget.closest("dialog")?.close();
    startTransition(() =>
      router.push(
        catalogHref(path, {
          ...state,
          ...filters,
          category_id: category ? String(category.id) : filters.category_id,
          page: undefined,
        }),
        { scroll: false },
      ),
    );
  }

  return (
    <form onSubmit={apply} className="filter-form">
      {!category && (
        <label>
          Category
          <select name="category_id" defaultValue={state.category_id ?? ""}>
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Brand
        <select name="brand" defaultValue={state.brand ?? ""}>
          <option value="">All brands</option>
          {brands.map((brand) => (
            <option key={brand}>{brand}</option>
          ))}
        </select>
      </label>
      <fieldset className="price-fields">
        <legend>Price (PKR)</legend>
        <label>
          Min price
          <input
            type="number"
            name="min_price"
            min="0"
            max="9999999999.99"
            step="0.01"
            defaultValue={state.min_price}
          />
        </label>
        <label>
          Max price
          <input
            type="number"
            name="max_price"
            min="0"
            max="9999999999.99"
            step="0.01"
            defaultValue={state.max_price}
          />
        </label>
      </fieldset>
      <label>
        Availability
        <select name="availability" defaultValue={state.availability ?? ""}>
          <option value="">Any availability</option>
          <option value="in_stock">In stock</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
      </label>
      <button type="submit" className="catalog-button" disabled={pending}>
        {pending ? "Applying filters…" : "Apply filters"}
      </button>
      <Link
        className="text-link reset-filters"
        href={catalogHref(path, {
          q: state.q,
          vehicle_id: state.vehicle_id,
          sort: state.sort,
        })}
        onClick={(event) => event.currentTarget.closest("dialog")?.close()}
      >
        Reset filters
      </Link>
    </form>
  );
}

export function CatalogFilters(props: Controls) {
  const count = facets.filter(
    (key) => props.state[key] && (key !== "category_id" || !props.category),
  ).length;
  const label = count ? `Filters (${count})` : "Filters";
  const key = catalogHref(props.path, props.state);
  return (
    <>
      <aside className="catalog-filter-rail" aria-label="Catalog filters">
        <h2>{label}</h2>
        <FilterForm key={key} {...props} />
      </aside>
      <Drawer label={label} title={label} className="catalog-filter-drawer">
        <FilterForm key={key} {...props} />
      </Drawer>
    </>
  );
}

export function CatalogSort({
  state,
  path,
}: {
  state: CatalogState;
  path: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="catalog-sort">
      <span>Sort by</span>
      <select
        defaultValue={state.sort ?? "featured"}
        disabled={pending}
        onChange={(event) => {
          const sort = event.target.value;
          startTransition(() =>
            router.push(
              catalogHref(path, { ...state, sort, page: undefined }),
              { scroll: false },
            ),
          );
        }}
      >
        <option value="featured">Featured</option>
        <option value="name_asc">Name A–Z</option>
        <option value="price_asc">Price low to high</option>
        <option value="price_desc">Price high to low</option>
      </select>
    </label>
  );
}

export function RetryCatalog() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="catalog-button"
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? "Retrying…" : "Try again"}
    </button>
  );
}
