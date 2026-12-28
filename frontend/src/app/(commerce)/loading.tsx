import { CatalogLoading } from "@/features/catalog/presentation";

export default function LoadingPurchase() {
  return (
    <div className="layout-shell commerce-page">
      <CatalogLoading title="Loading purchase details…" />
    </div>
  );
}
