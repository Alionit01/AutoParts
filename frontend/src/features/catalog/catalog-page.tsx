import Link from "next/link";
import { Suspense } from "react";
import { getBrands, getCategories, getProducts, getVehicles } from "./api";
import { CatalogFilters, CatalogSort } from "./catalog-controls";
import { CatalogSearch } from "./catalog-search";
import type { Category, ProductPage } from "./contracts";
import { catalogHref, type CatalogState } from "./filters";
import {
  CatalogError,
  CatalogLoading,
  DemoNote,
  ProductGrid,
} from "./presentation";
import { VehicleSelector } from "./vehicle-selector";

function Pagination({
  result,
  path,
  state,
}: {
  result: ProductPage;
  path: string;
  state: CatalogState;
}) {
  if (result.total_pages < 2 || result.page > result.total_pages) return null;
  return (
    <nav className="catalog-pagination" aria-label="Pagination">
      {result.page > 1 && (
        <Link
          href={catalogHref(path, { ...state, page: String(result.page - 1) })}
          className="text-link"
        >
          Previous
        </Link>
      )}
      <span>
        Page {result.page} of {result.total_pages}
      </span>
      {result.page < result.total_pages && (
        <Link
          href={catalogHref(path, { ...state, page: String(result.page + 1) })}
          className="text-link"
        >
          Next
        </Link>
      )}
    </nav>
  );
}

async function CatalogInventory({
  state,
  path,
  category,
}: {
  state: CatalogState;
  path: string;
  category?: Category;
}) {
  const [products, categories, brands, vehicles] = await Promise.all([
    getProducts(state),
    getCategories(),
    getBrands(),
    getVehicles(),
  ]);
  if (
    products.status === "unavailable" ||
    categories.status !== "ok" ||
    brands.status !== "ok" ||
    vehicles.status !== "ok"
  )
    return <CatalogError />;

  const reset = catalogHref(path, { q: state.q });
  return (
    <>
      <VehicleSelector
        key={state.vehicle_id}
        compact
        vehicles={vehicles.data}
        state={state}
        target={path}
      />
      <div className="catalog-workbench">
        <CatalogFilters
          state={state}
          path={path}
          category={category}
          categories={categories.data}
          brands={brands.data}
        />
        {products.status === "ok" ? (
          <>
            <div className="catalog-results-toolbar">
              <p role="status">
                {products.data.total}{" "}
                {products.data.total === 1 ? "part" : "parts"}
              </p>
              <CatalogSort state={state} path={path} />
            </div>
            <div className="catalog-results-main">
              {products.data.items.some((product) => product.is_demo) && (
                <DemoNote />
              )}
              {products.data.items.length ? (
                <>
                  <ProductGrid products={products.data.items} state={state} />
                  <Pagination
                    result={products.data}
                    path={path}
                    state={state}
                  />
                </>
              ) : (
                <div className="catalog-message">
                  <h2>
                    {products.data.total > 0
                      ? "This page is empty"
                      : "No matching parts"}
                  </h2>
                  <p>
                    {products.data.total > 0
                      ? "Return to the first page to see the available results."
                      : "Try a different search or remove filters to widen your results."}
                  </p>
                  <Link
                    className="text-link"
                    href={
                      products.data.total > 0
                        ? catalogHref(path, { ...state, page: undefined })
                        : catalogHref(path, { vehicle_id: state.vehicle_id })
                    }
                  >
                    {products.data.total > 0
                      ? "Go to first page"
                      : "Clear search and filters"}
                  </Link>
                  {state.vehicle_id && products.data.total === 0 && (
                    <Link
                      className="text-link"
                      href={catalogHref(path, {
                        ...state,
                        vehicle_id: undefined,
                        page: undefined,
                      })}
                    >
                      Clear vehicle
                    </Link>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="catalog-results-main catalog-message">
            <h2>Check your filters</h2>
            <p role="alert">
              {products.status === "missing"
                ? "The selected vehicle could not be found."
                : "A filter has an invalid value. Check the price range and other filter values."}
            </p>
            <Link className="text-link" href={reset}>
              Clear filters and vehicle
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

export function CatalogPage({
  state,
  path,
  category,
  search = false,
}: {
  state: CatalogState;
  path: string;
  category?: Category;
  search?: boolean;
}) {
  return (
    <div className="layout-shell catalog-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href={catalogHref("/", { vehicle_id: state.vehicle_id })}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        {category ? (
          <Link
            href={catalogHref("/products", { vehicle_id: state.vehicle_id })}
          >
            Parts
          </Link>
        ) : (
          <span aria-current="page">{search ? "Search" : "Parts"}</span>
        )}
        {category && (
          <>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{category.name}</span>
          </>
        )}
      </nav>
      <div className="catalog-title-row">
        <div>
          <h1>{category?.name ?? (search ? "Search results" : "All parts")}</h1>
          {state.q && (
            <p>
              Search results for <strong>“{state.q}”</strong>
            </p>
          )}
        </div>
        <CatalogSearch
          key={state.q}
          state={state}
          action={category ? path : "/search"}
        />
      </div>
      <Suspense fallback={<CatalogLoading title="Loading parts…" />}>
        <CatalogInventory state={state} path={path} category={category} />
      </Suspense>
    </div>
  );
}
