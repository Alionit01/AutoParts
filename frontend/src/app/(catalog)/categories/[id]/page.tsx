import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategory } from "@/features/catalog/api";
import { CatalogPage } from "@/features/catalog/catalog-page";
import { readFilters, type SearchParams } from "@/features/catalog/filters";
import { CatalogError } from "@/features/catalog/presentation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await getCategory((await params).id);
  return {
    title:
      result.status === "ok"
        ? `${result.data.name} | AutoParts`
        : "Categories | AutoParts",
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { id } = await params;
  const result = await getCategory(id);
  if (result.status === "missing" || result.status === "invalid") notFound();
  if (result.status !== "ok")
    return (
      <div className="layout-shell catalog-page">
        <CatalogError />
      </div>
    );
  return (
    <CatalogPage
      state={{ ...readFilters(await searchParams), category_id: id }}
      path={`/categories/${id}`}
      category={result.data}
    />
  );
}
