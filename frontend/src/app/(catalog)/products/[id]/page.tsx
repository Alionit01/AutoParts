import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, getVehicles } from "@/features/catalog/api";
import { CatalogImage } from "@/features/catalog/catalog-image";
import {
  CatalogError,
  DemoNote,
  StockStatus,
} from "@/features/catalog/presentation";
import {
  catalogHref,
  formatPkr,
  listingPath,
  readFilters,
  vehicleLabel,
  type SearchParams,
} from "@/features/catalog/filters";
import { VehicleSelector } from "@/features/catalog/vehicle-selector";
import { AddToCart } from "@/features/commerce/cart-forms";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
};

const productForPage = cache(async (id: string, vehicleId?: string) => {
  const vehicles = await getVehicles();
  const selected =
    vehicles.status === "ok"
      ? vehicles.data.find((item) => String(item.id) === vehicleId)
      : undefined;
  const result = await getProduct(id, selected && String(selected.id));
  return { result, vehicles, selected };
});

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { result } = await productForPage(id, readFilters(query).vehicle_id);
  return {
    title:
      result.status === "ok"
        ? `${result.data.name} | AutoParts`
        : "Part details | AutoParts",
  };
}

export default async function ProductDetails({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const state = readFilters(query);
  const { result, vehicles, selected } = await productForPage(
    id,
    state.vehicle_id,
  );
  if (result.status === "missing" || result.status === "invalid") notFound();
  if (result.status !== "ok")
    return (
      <div className="layout-shell catalog-page">
        <CatalogError />
      </div>
    );

  const product = result.data;
  const path = `/products/${id}`;
  const browse = catalogHref(listingPath(state), state);
  return (
    <div className="layout-shell catalog-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href={catalogHref("/", { vehicle_id: state.vehicle_id })}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={catalogHref("/products", { vehicle_id: state.vehicle_id })}>
          Parts
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={catalogHref(`/categories/${product.category.id}`, {
            vehicle_id: state.vehicle_id,
          })}
        >
          {product.category.name}
        </Link>
      </nav>
      <Link className="text-link detail-back" href={browse}>
        ← Back to parts
      </Link>
      <article className="product-detail">
        <div className="product-detail-photo product-image">
          <CatalogImage
            key={product.image_url}
            source={product.image_url}
            alt={
              product.is_demo
                ? `Illustrative view of ${product.name}`
                : product.name
            }
            sizes="(min-width: 56rem) 48vw, 94vw"
          />
        </div>
        <div className="product-detail-copy">
          <p className="product-brand">{product.brand}</p>
          <h1>{product.name}</h1>
          <p className="detail-price">{formatPkr(product.price)}</p>
          <p className="detail-stock">
            <StockStatus stock={product.stock} />
            {product.stock > 0 && <span>{product.stock} available</span>}
          </p>
          <section
            className="detail-fitment-summary"
            aria-label="Compatibility"
          >
            {selected ? (
              <div>
                <strong
                  className={
                    product.matches_vehicle
                      ? "fitment-match"
                      : "stock-unavailable"
                  }
                >
                  {product.matches_vehicle
                    ? "Fits selected vehicle"
                    : "No matching fitment"}
                </strong>
                <p>{vehicleLabel(selected)}</p>
              </div>
            ) : (
              <strong>Select a vehicle to check fitment.</strong>
            )}
            <a className="text-link" href="#detail-fitment-title">
              Check vehicle fitment
            </a>
          </section>
          <AddToCart
            productId={product.id}
            path={catalogHref(path, state)}
            available={product.stock > 0}
          />
          <dl className="part-specs">
            <div>
              <dt>SKU</dt>
              <dd>{product.sku}</dd>
            </div>
            <div>
              <dt>Brand</dt>
              <dd>{product.brand}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{product.category.name}</dd>
            </div>
          </dl>
          <p className="part-description">{product.description}</p>
          {product.is_demo && <DemoNote />}
        </div>
      </article>
      <section
        className="detail-fitment"
        aria-labelledby="detail-fitment-title"
      >
        <div className="storefront-section-head">
          <h2 id="detail-fitment-title">Will this part fit?</h2>
        </div>
        {vehicles.status === "ok" ? (
          <>
            {!selected && state.vehicle_id && (
              <p role="alert">
                That vehicle is unavailable. Choose another or{" "}
                <Link
                  className="text-link"
                  href={catalogHref(path, {
                    ...state,
                    vehicle_id: undefined,
                  })}
                >
                  clear the selection
                </Link>
                .
              </p>
            )}
            <VehicleSelector
              key={state.vehicle_id}
              compact
              vehicles={vehicles.data}
              state={state}
              target={path}
            />
          </>
        ) : (
          <CatalogError title="Vehicle selection is temporarily unavailable." />
        )}
      </section>
    </div>
  );
}
