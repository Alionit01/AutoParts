import Link from "next/link";
import { AdminHeading } from "@/features/admin/presentation";

export default function AdminMissing() {
  return (
    <>
      <AdminHeading title="Record could not be found" />
      <Link className="text-link" href="/admin">
        Back to administration
      </Link>
    </>
  );
}
