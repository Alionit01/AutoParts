import Link from "next/link";
import { CommercePage } from "@/features/commerce/presentation";

export default function MissingOrder() {
  return (
    <CommercePage title="Order could not be found">
      <Link href="/account/orders" className="catalog-button">
        View order history
      </Link>
    </CommercePage>
  );
}
