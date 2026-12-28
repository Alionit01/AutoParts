import { notFound } from "next/navigation";
import { isSection } from "@/features/admin/contracts";
import { AdminList } from "@/features/admin/lists";

export default async function AdminSection({
  params,
  searchParams,
}: PageProps<"/admin/[section]">) {
  const [{ section }, query] = await Promise.all([params, searchParams]);
  if (!isSection(section)) notFound();
  return <AdminList section={section} query={query} />;
}
