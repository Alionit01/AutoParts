import type { Metadata } from "next";
import { CatalogPage } from "@/features/catalog/catalog-page";
import { readFilters, type SearchParams } from "@/features/catalog/filters";

export const metadata: Metadata = { title: "Search parts | AutoParts" };

export default async function Search({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <CatalogPage
      state={readFilters(await searchParams)}
      path="/search"
      search
    />
  );
}
