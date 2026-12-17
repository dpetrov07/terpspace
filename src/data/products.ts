import catalog from "./product-catalog.json";
import { inches } from "./units";

export type ProductCategory = "mini-fridge" | "microwave" | "shelving" | "cart" | "seating" | "lamp" | "storage";
export type ProductModel = { base: "fridge" | "microwave" | "cube-shelf" | "cart" | "chair" | "box" } & (
  | { kind: "procedural"; representation: "approximate" }
  | { kind: "glb"; src: string; representation: "approximate" | "official"; license: string; attribution: string }
);

export type Product = {
  id: string;
  name: string;
  retailer: string;
  category: ProductCategory;
  color: string;
  colorHex: string;
  thumbnail: string;
  productUrl: string;
  affiliateUrl?: string;
  regularPriceUsd?: number;
  model: ProductModel;
  dimensionsInches: { length: number; depth: number; height: number };
  dimensions: { length: number; depth: number; height: number };
};

function defineProduct(input: Omit<Product, "dimensions">): Product {
  const { length, depth, height } = input.dimensionsInches;
  return { ...input, dimensions: { length: inches(length), depth: inches(depth), height: inches(height) } };
}

export type ProductId = keyof typeof catalog;
export const products = Object.fromEntries(
  Object.entries(catalog).map(([id, item]) => [id, defineProduct(item as Omit<Product, "dimensions">)]),
) as Record<ProductId, Product>;

export function isProductId(id: string): id is ProductId { return Object.hasOwn(products, id); }
