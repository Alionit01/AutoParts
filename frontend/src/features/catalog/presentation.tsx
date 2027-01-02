import Link from "next/link";
import { CatalogImage } from "./catalog-image";
import { RetryCatalog } from "./catalog-controls";
import type { Product } from "./contracts";
import { catalogHref, formatPkr, type CatalogState } from "./filters";

export function DemoNote() {
  return (
    <p className="demo-note">
      <strong>Demo catalog.</strong> Prices, stock and vehicle fitment are
      simulated.
    </p>
  );
}

export function CatalogLoading({
  title = "Loading catalog…",
}: {
  title?: string;
}) {
  return (
    <div className="catalog-loading" role="status">
      <p>{title}</p>
      <div className="loading-rule" aria-hidden="true" />
    </div>
  );
}

export function CatalogError({
  title = "The catalog is temporarily unavailable.",
}: {
  title?: string;
}) {
  return (
    <div className="catalog-message">
      <p role="alert">{title}</p>
      <RetryCatalog />
    </div>
  );
}

export function StockStatus({ stock }: { stock: number }) {
  return (
    <span className={stock > 0 ? "stock-available" : "stock-unavailable"}>
      {stock > 0 ? "In stock" : "Out of stock"}
    </span>
  );
}

export function ProductGrid({
  products,
  state,
}: {
  products: Product[];
  state: CatalogState;
}) {
  return (
    <ul className="product-grid" role="list">
      {products.map((product) => (
        <li className="product-tile" key={product.id}>
          <Link
            className="product-link"
            href={catalogHref(`/products/${product.id}`, state)}
          >
            <div className="product-image">
              <CatalogImage
                key={product.image_url}
                source={product.image_url}
                sizes="(min-width: 72rem) 25vw, (min-width: 42rem) 42vw, 94vw"
              />
            </div>
            <div className="product-info">
              <p className="product-brand">{product.brand}</p>
              <h3>{product.name}</h3>
              <p className="product-sku">{product.sku}</p>
              <p className="product-price">{formatPkr(product.price)}</p>
              <p className="product-status">
                <StockStatus stock={product.stock} />
                {product.matches_vehicle && (
                  <span className="fitment-match">Fits selected vehicle</span>
                )}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
