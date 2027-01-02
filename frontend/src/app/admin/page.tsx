import Link from "next/link";
import { sectionLabels } from "@/features/admin/contracts";
import { AdminHeading } from "@/features/admin/presentation";
import { SignOutForm } from "@/features/auth/account-forms";
import { getViewer } from "@/features/auth/server";

const descriptions = {
  products: "Edit part details, adjust stock and assign vehicle fitments.",
  categories: "Organize the catalog and control category visibility.",
  vehicles: "Maintain make, model, year and variant records.",
  orders: "Review delivery details and update order status.",
};

export default async function Admin() {
  const viewer = await getViewer("admin");
  if (viewer.status !== "authenticated") return null;

  return (
    <>
      <AdminHeading title="Administration" />
      <p className="admin-intro">
        Signed in as <strong>{viewer.user.display_name}</strong>.
      </p>
      {viewer.user.is_demo && (
        <p className="commerce-muted">Demo administrator account</p>
      )}
      <ul className="admin-overview" role="list">
        {(Object.keys(sectionLabels) as (keyof typeof sectionLabels)[]).map(
          (section) => (
            <li key={section}>
              <Link href={`/admin/${section}`} className="text-link">
                {sectionLabels[section]}
              </Link>
              <p>{descriptions[section]}</p>
            </li>
          ),
        )}
      </ul>
      <div className="commerce-actions admin-account">
        <Link className="text-link" href="/account">
          Your account
        </Link>
        <SignOutForm />
      </div>
    </>
  );
}
