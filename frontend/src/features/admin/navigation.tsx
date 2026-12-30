"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sectionLabels } from "./contracts";

export function AdminNavigation() {
  const path = usePathname();
  const links = [
    ["/admin", "Overview"],
    ...Object.entries(sectionLabels).map(([section, label]) => [
      `/admin/${section}`,
      label,
    ]),
  ];
  return (
    <nav aria-label="Administration" className="admin-navigation">
      <ul role="list">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={
                path === href ||
                (href !== "/admin" && path.startsWith(`${href}/`))
                  ? "page"
                  : undefined
              }
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
