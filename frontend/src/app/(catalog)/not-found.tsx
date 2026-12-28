import Link from "next/link";

export default function CatalogNotFound() {
  return (
    <section className="layout-shell catalog-page catalog-not-found">
      <h1>Page not found</h1>
      <p>This part or category is unavailable.</p>
      <Link className="catalog-button" href="/products">
        Browse all parts
      </Link>
    </section>
  );
}
