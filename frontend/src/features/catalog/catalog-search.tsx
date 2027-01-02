"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";
import { catalogHref, catalogQuery, type CatalogState } from "./filters";

export function CatalogSearch({
  state,
  action = "/search",
}: {
  state: CatalogState;
  action?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    const href = catalogHref(action, { ...state, page: undefined, q });
    startTransition(() => router.push(href));
  }

  return (
    <form
      action={action}
      onSubmit={search}
      role="search"
      aria-label="Parts search"
      className="catalog-search"
    >
      {Array.from(
        catalogQuery({ ...state, q: undefined, page: undefined }),
        ([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ),
      )}
      <label className="sr-only" htmlFor="parts-search">
        Search by part name, brand or SKU
      </label>
      <input
        type="search"
        id="parts-search"
        name="q"
        defaultValue={state.q}
        placeholder="Search part name, brand or SKU"
        maxLength={100}
      />
      <button className="catalog-button" type="submit" disabled={pending}>
        {pending ? "Searching…" : "Search"}
      </button>
    </form>
  );
}
