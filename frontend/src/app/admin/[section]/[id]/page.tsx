import { notFound } from "next/navigation";
import { isSection, validId } from "@/features/admin/contracts";
import {
  CategoryEditor,
  OrderEditor,
  ProductEditor,
  VehicleEditor,
} from "@/features/admin/editor";

export default async function AdminRecord({
  params,
  searchParams,
}: PageProps<"/admin/[section]/[id]">) {
  const [{ section, id }, query] = await Promise.all([params, searchParams]);
  if (!isSection(section) || (id !== "new" && !validId(id))) notFound();
  const record = id === "new" ? null : id;
  switch (section) {
    case "products":
      return (
        <ProductEditor
          id={record}
          search={
            typeof query.vehicle === "string"
              ? query.vehicle.trim().slice(0, 100)
              : ""
          }
        />
      );
    case "categories":
      return <CategoryEditor id={record} />;
    case "vehicles":
      return <VehicleEditor id={record} />;
    case "orders":
      if (!record) notFound();
      return <OrderEditor id={record} />;
  }
}
