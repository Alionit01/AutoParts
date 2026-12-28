import type { Metadata } from "next";
import { CustomerOrderPage } from "@/features/commerce/order-page";

export const metadata: Metadata = { title: "Order confirmation | AutoParts" };

export default async function ConfirmationPage({
  params,
}: PageProps<"/account/orders/[id]/confirmation">) {
  return <CustomerOrderPage id={(await params).id} confirmation />;
}
