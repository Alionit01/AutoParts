import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminNavigation } from "@/features/admin/navigation";
import { AdminError, AdminHeading } from "@/features/admin/presentation";
import { getViewer } from "@/features/auth/server";
import "./admin.css";

export const metadata: Metadata = { title: "Administration | AutoParts" };

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const viewer = await getViewer("admin");
  if (viewer.status === "signed-out") redirect("/login");

  return (
    <div className="layout-shell admin-shell">
      {viewer.status === "authenticated" ? (
        <>
          <AdminNavigation />
          {children}
        </>
      ) : (
        <>
          <AdminHeading title="Administration" />
          {viewer.status === "forbidden" ? (
            <>
              <p role="alert" className="account-error">
                Administrator access is required.
              </p>
              <Link className="text-link" href="/account">
                Back to your account
              </Link>
            </>
          ) : (
            <AdminError />
          )}
        </>
      )}
    </div>
  );
}
