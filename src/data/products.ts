import { inches } from "./units";

export type ProductCategory = "mini-fridge" | "microwave" | "shelving" | "cart" | "seating" | "lamp" | "storage";
export type ProductModel =
  | { kind: "procedural"; base: "fridge" | "microwave" | "cube-shelf" | "cart" | "chair"; representation: "approximate" }
  | { kind: "glb"; src: string; representation: "approximate" | "official"; license: string; attribution: string };

export type Product = {
  id: string;
  name: string;
  retailer: "IKEA" | "Target" | "Walmart" | "Amazon";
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

// Dimensions are retailer-listed overall W × D × H. Thumbnails and 3D models are original approximations.
export const products = {
  "target-whirlpool-wh31s1e": defineProduct({
    id: "target-whirlpool-wh31s1e", name: "Whirlpool 3.1 cu ft mini refrigerator", retailer: "Target", category: "mini-fridge",
    color: "Stainless steel", colorHex: "#aeb5b7", thumbnail: "/product-thumbnails/fridge.svg",
    regularPriceUsd: 219.99,
    productUrl: "https://www.target.com/p/-/A-17304429", model: { kind: "procedural", base: "fridge", representation: "approximate" },
    dimensionsInches: { length: 19.13, depth: 21.1, height: 32.8 },
  }),
  "target-whirlpool-wh31bke": defineProduct({
    id: "target-whirlpool-wh31bke", name: "Whirlpool 3.1 cu ft mini refrigerator", retailer: "Target", category: "mini-fridge",
    color: "Black", colorHex: "#292b2e", thumbnail: "/product-thumbnails/fridge-black.svg",
    regularPriceUsd: 209.99,
    productUrl: "https://www.target.com/p/-/A-51812669", model: { kind: "procedural", base: "fridge", representation: "approximate" },
    dimensionsInches: { length: 19.13, depth: 21.1, height: 32.8 },
  }),
  "target-black-decker-50568401": defineProduct({
    id: "target-black-decker-50568401", name: "BLACK+DECKER 0.7 cu ft microwave", retailer: "Target", category: "microwave",
    color: "Black", colorHex: "#303237", thumbnail: "/product-thumbnails/microwave.svg",
    regularPriceUsd: 79.99,
    productUrl: "https://www.target.com/p/-/A-50568401", model: { kind: "procedural", base: "microwave", representation: "approximate" },
    dimensionsInches: { length: 17.3, depth: 13, height: 10.2 },
  }),
  "ikea-kallax-20631663": defineProduct({
    id: "ikea-kallax-20631663", name: "KALLAX shelf unit", retailer: "IKEA", category: "shelving",
    color: "White", colorHex: "#eeeae2", thumbnail: "/product-thumbnails/shelf.svg",
    regularPriceUsd: 79.99,
    productUrl: "https://www.ikea.com/us/en/p/kallax-shelf-unit-white-20631663/", model: { kind: "procedural", base: "cube-shelf", representation: "approximate" },
    dimensionsInches: { length: 30.125, depth: 15.375, height: 57.625 },
  }),
  "ikea-raskog-40582181": defineProduct({
    id: "ikea-raskog-40582181", name: "RÅSKOG utility cart", retailer: "IKEA", category: "cart",
    color: "Black", colorHex: "#292d2e", thumbnail: "/product-thumbnails/cart.svg",
    regularPriceUsd: 39.99,
    productUrl: "https://www.ikea.com/us/en/p/raskog-utility-cart-black-40582181/", model: { kind: "procedural", base: "cart", representation: "approximate" },
    dimensionsInches: { length: 17.75, depth: 13.75, height: 30.375 },
  }),
  "ikea-raskog-30586783": defineProduct({
    id: "ikea-raskog-30586783", name: "RÅSKOG utility cart", retailer: "IKEA", category: "cart",
    color: "White", colorHex: "#e9e8e3", thumbnail: "/product-thumbnails/cart-white.svg",
    regularPriceUsd: 39.99,
    productUrl: "https://www.ikea.com/us/en/p/raskog-utility-cart-white-30586783/", model: { kind: "procedural", base: "cart", representation: "approximate" },
    dimensionsInches: { length: 17.75, depth: 13.75, height: 30.375 },
  }),
  "ikea-sandsberg-30605423": defineProduct({
    id: "ikea-sandsberg-30605423", name: "SANDSBERG chair", retailer: "IKEA", category: "seating",
    color: "Black", colorHex: "#282b2b", thumbnail: "/product-thumbnails/chair.svg",
    regularPriceUsd: 15,
    productUrl: "https://www.ikea.com/us/en/p/sandsberg-chair-black-30605423/", model: { kind: "procedural", base: "chair", representation: "approximate" },
    dimensionsInches: { length: 15.375, depth: 18.5, height: 30.375 },
  }),
} as const satisfies Record<string, Product>;

export type ProductId = keyof typeof products;
export function isProductId(id: string): id is ProductId { return id in products; }
