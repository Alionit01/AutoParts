import Link from "next/link";
import { Suspense } from "react";
import {
  getCategories,
  getProducts,
  getVehicles,
} from "@/features/catalog/api";
import {
  catalogHref,
  readFilters,
  type SearchParams,
} from "@/features/catalog/filters";
import {
  CatalogError,
  CatalogLoading,
  DemoNote,
  ProductGrid,
} from "@/features/catalog/presentation";
import { StorefrontHero } from "@/features/catalog/storefront-hero";
import { VehicleSelector } from "@/features/catalog/vehicle-selector";

async function HomeFitment({ vehicleId }: { vehicleId?: string }) {
  const vehicles = await getVehicles();
  if (vehicles.status !== "ok")
    return (
      <CatalogError title="Vehicle selection is temporarily unavailable." />
    );
  return (
    <VehicleSelector
      key={vehicleId}
      vehicles={vehicles.data}
      state={{ vehicle_id: vehicleId }}
      target="/products"
    />
  );
}

async function FeaturedProducts({ vehicleId }: { vehicleId?: string }) {
  const products = await getProducts(
    { sort: "featured", availability: "in_stock", vehicle_id: vehicleId },
    4,
  );
  if (products.status === "missing" || products.status === "invalid") {
    return (
      <p role="alert">
        That vehicle selection is unavailable.{" "}
        <Link className="text-link" href="/">
          Clear vehicle
        </Link>
      </p>
    );
  }
  if (products.status !== "ok") return <CatalogError />;
  if (!products.data.items.length)
    return <p>No featured parts are available for this selection.</p>;
  return (
    <ProductGrid
      products={products.data.items}
      state={{ vehicle_id: vehicleId }}
    />
  );
}

async function CategoryDirectory({ vehicleId }: { vehicleId?: string }) {
  const categories = await getCategories();
  if (categories.status !== "ok")
    return <CatalogError title="Categories are temporarily unavailable." />;
  if (!categories.data.length) return <p>No categories are available yet.</p>;
  return (
    <ul className="category-directory" role="list">
      {categories.data.map((category) => (
        <li key={category.id}>
          <Link
            href={catalogHref(`/categories/${category.id}`, {
              vehicle_id: vehicleId,
            })}
          >
            <span>{category.name}</span>
            <small>{category.product_count} parts</small>
            <span aria-hidden="true" className="category-arrow">
              ↗
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { vehicle_id } = readFilters(await searchParams);
  return (
    <>
      <StorefrontHero vehicleId={vehicle_id} />
      <div className="layout-shell home-fitment">
        <Suspense
          fallback={<CatalogLoading title="Loading vehicle selector…" />}
        >
          <HomeFitment vehicleId={vehicle_id} />
        </Suspense>
      </div>
      <section
        className="layout-shell storefront-section"
        aria-labelledby="featured-title"
      >
        <div className="storefront-section-head">
          <h2 id="featured-title">Featured parts</h2>
          <Link
            className="text-link"
            href={catalogHref("/products", { vehicle_id })}
          >
            Browse all parts <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <DemoNote />
        <Suspense fallback={<CatalogLoading title="Loading featured parts…" />}>
          <FeaturedProducts vehicleId={vehicle_id} />
        </Suspense>
      </section>
      <section
        className="storefront-category-section"
        id="categories"
        aria-labelledby="categories-title"
      >
        <div className="layout-shell storefront-section">
          <div className="storefront-section-head">
            <h2 id="categories-title">Shop by category</h2>
          </div>
          <Suspense fallback={<CatalogLoading title="Loading categories…" />}>
            <CategoryDirectory vehicleId={vehicle_id} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
