export type Category = { id: number; name: string; product_count: number };

export type Vehicle = {
  id: number;
  make: string;
  model: string;
  year: number;
  variant: string;
};

export type Product = {
  id: number;
  sku: string;
  name: string;
  brand: string;
  price: string;
  stock: number;
  image_url: string | null;
  category: Pick<Category, "id" | "name">;
  is_demo: boolean;
  matches_vehicle: boolean | null;
};

export type ProductDetail = Product & { description: string };

export type ProductPage = {
  items: Product[];
  total: number;
  total_pages: number;
  page: number;
  page_size: number;
};
