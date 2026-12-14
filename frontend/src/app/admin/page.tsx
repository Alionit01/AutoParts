import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutForm } from "@/features/auth/account-forms";
import { getViewer } from "@/features/auth/server";

export const metadata: Metadata = { title: "Administration | AutoParts" };

export default async function Admin() {
  const viewer = await getViewer("admin");
  if (viewer.status === "signed-out") redirect("/login");

  return (
    <section
      className="layout-shell account-page"
      aria-labelledby="admin-title"
    >
      <h1 className="account-title" id="admin-title">
        Administration
      </h1>
      {viewer.status === "authenticated" && (
        <div className="account-details">
          <p>
            Signed in as <strong>{viewer.user.display_name}</strong>.
          </p>
          {viewer.user.is_demo && <p>Demo administrator account</p>}
          <Link className="text-link" href="/account">
            Your account
          </Link>
          <SignOutForm />
        </div>
      )}
      {viewer.status === "forbidden" && (
        <>
          <p role="alert" className="account-error">
            Administrator access is required.
          </p>
          <Link className="text-link" href="/account">
            Back to your account
          </Link>
        </>
      )}
      {viewer.status === "unavailable" && (
        <p role="alert" className="account-error">
          Account services are temporarily unavailable. Try reloading this page.
        </p>
      )}
    </section>
  );
}
