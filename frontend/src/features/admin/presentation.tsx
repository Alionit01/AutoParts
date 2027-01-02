import Link from "next/link";
import type { ReactNode } from "react";
import { CommerceError } from "@/features/commerce/presentation";
import type { Page } from "./contracts";

export function AdminHeading({
  title,
  action,
  back,
}: {
  title: string;
  action?: { label: string; href: string };
  back?: { label: string; href: string };
}) {
  return (
    <>
      {back && (
        <Link className="text-link" href={back.href}>
          {back.label}
        </Link>
      )}
      <div className="admin-heading">
        <h1 className="account-title">{title}</h1>
        {action && (
          <Link className="catalog-button" href={action.href}>
            {action.label}
          </Link>
        )}
      </div>
    </>
  );
}

export function AdminPanel({
  title,
  children,
  id,
}: {
  title: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <section className="admin-panel" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

export function AdminError() {
  return (
    <CommerceError message="Administration data is temporarily unavailable." />
  );
}

export function AdminTable({
  columns,
  rows,
  label,
  empty,
}: {
  columns: string[];
  rows: { id: number; cells: ReactNode[] }[];
  label: string;
  empty: string;
}) {
  if (!rows.length) return <p className="admin-empty">{empty}</p>;
  return (
    <table className="admin-table">
      <caption className="sr-only">{label}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, cells }) => (
          <tr key={id}>
            <th scope="row">{cells[0]}</th>
            {cells.slice(1).map((cell, index) => (
              <td key={columns[index + 1]}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AdminPagination({
  data,
  path,
  query,
}: {
  data: Page<unknown>;
  path: string;
  query: URLSearchParams;
}) {
  if (data.total_pages <= 1 && data.page === 1) return null;
  function href(page: number) {
    const next = new URLSearchParams(query);
    if (page === 1) next.delete("page");
    else next.set("page", String(page));
    const params = next.toString();
    return params ? `${path}?${params}` : path;
  }
  return (
    <nav className="admin-pagination" aria-label="Pagination">
      {data.page > 1 && (
        <Link className="text-link" href={href(data.page - 1)}>
          Previous
        </Link>
      )}
      {data.total_pages > 0 && (
        <p>
          Page {data.page} of {data.total_pages}
        </p>
      )}
      {data.page < data.total_pages && (
        <Link className="text-link" href={href(data.page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}

export function Visibility({ active }: { active: boolean }) {
  return (
    <span className={active ? "admin-success" : "commerce-muted"}>
      {active ? "Active" : "Inactive"}
    </span>
  );
}
