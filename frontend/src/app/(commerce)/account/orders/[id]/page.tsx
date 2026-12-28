import type { Metadata } from "next";
import { CustomerOrderPage } from "@/features/commerce/order-page";

export const metadata: Metadata = { title: "Order details | AutoParts" };

export default async function OrderPage({
  params,
}: PageProps<"/account/orders/[id]">) {
  return <CustomerOrderPage id={(await params).id} />;
}
