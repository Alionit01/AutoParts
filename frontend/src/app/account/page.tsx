import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm, SignOutForm } from "@/features/auth/account-forms";
import { getViewer } from "@/features/auth/server";

export const metadata: Metadata = { title: "Your account | AutoParts" };

export default async function Account() {
  const viewer = await getViewer();
  if (viewer.status === "signed-out") redirect("/login");

  return (
    <section
      className="layout-shell account-page"
      aria-labelledby="account-title"
    >
      <h1 className="account-title" id="account-title">
        Your account
      </h1>
      {viewer.status === "authenticated" ? (
        <div className="account-details">
          <dl>
            <div>
              <dt>Email address</dt>
              <dd>{viewer.user.email}</dd>
            </div>
            <div>
              <dt>Account type</dt>
              <dd>
                {viewer.user.role === "admin" ? "Administrator" : "Customer"}
                {viewer.user.is_demo && " · Demo account"}
              </dd>
            </div>
          </dl>
          <ProfileForm initialName={viewer.user.display_name} />
          <nav aria-label="Account" className="commerce-actions">
            <Link className="text-link" href="/account/orders">
              Order history
            </Link>
            {viewer.user.role === "admin" && (
              <Link className="text-link" href="/admin">
                Administration
              </Link>
            )}
          </nav>
          <SignOutForm />
        </div>
      ) : (
        <p role="alert" className="account-error">
          Account services are temporarily unavailable. Try reloading this page.
        </p>
      )}
    </section>
  );
}
