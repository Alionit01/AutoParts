export type CartLine = {
  product_id: number;
  name: string;
  sku: string;
  image_url: string | null;
  quantity: number;
  unit_price: string;
  subtotal: string;
  available: number;
  issue: string | null;
};

export type Cart = {
  items: CartLine[];
  unit_count: number;
  total: string;
  quote_version: string;
  can_checkout: boolean;
};

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

export type OrderSummary = {
  id: number;
  status: OrderStatus;
  total: string;
  created_at: string;
};

export type Order = OrderSummary & {
  recipient_name: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  items: {
    id: number;
    product_id: number;
    name: string;
    sku: string;
    quantity: number;
    unit_price: string;
    subtotal: string;
  }[];
};

export type ActionState = { message?: string; success?: boolean };
export type DeliveryField = "recipient_name" | "phone" | "address" | "city";
export type CheckoutState = {
  message?: string;
  errors?: Partial<Record<DeliveryField, string>>;
  review?: { cart: Cart; key: string };
  keyReused?: boolean;
};
