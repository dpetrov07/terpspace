import { furniture as pyonChenFurniture } from "./buildings/pyon-chen/furniture";
import { furniture as johnsonWhittleFurniture } from "./buildings/johnson-whittle/furniture";
import { products } from "./products";
import { inches } from "./units";
import { defineFurniture, type FurnitureDefinition } from "./furniture-definition";

function accessory(id: string, name: string, category: FurnitureDefinition["category"], length: number, depth: number, height: number) {
  return defineFurniture({ id, name, category, buildingId: "shared", dimensionsInches: { length, depth, height },
    confidence: { length: "unknown", depth: "unknown", height: "unknown" }, specifications: [], notes: [] });
}

export const accessories = {
  sheet: accessory("sheet", "Fitted sheet", "bedding", 80, 36, .25),
  comforter: accessory("comforter", "Comforter", "bedding", 80, 36, 2),
  blanket: accessory("blanket", "Throw blanket", "bedding", 24, 36, 1),
  poster: accessory("poster", "Sunset poster", "wall-art", 18, .12, 24),
  mirror: accessory("mirror", "Wall mirror", "wall-art", 16, 1, 48),
  print: accessory("print", "Framed wall art", "wall-art", 24, 1, 16),
  mat: accessory("mat", "Floor mat", "rug", 30, 18, .25),
};

export const furniture = { ...accessories, ...pyonChenFurniture, ...johnsonWhittleFurniture, ...products };
export type FurnitureId = keyof typeof furniture;
export type { FurnitureDefinition } from "./furniture-definition";

// The adjustable GLB's mattress and rails move together. Lower settings are estimates.
export const bedLevels = { low: 12, medium: 21, high: 30 } as const;
export const beddingColors = ["#f2ede2", "#98a88a", "#778dab", "#c27a66", "#b7a3cc", "#3c4151"];

export function shelfGrid(width: number, height: number) {
  const cell = inches(13.125), divider = inches(.625), pitch = cell + divider;
  const columns = Math.round(width / pitch), rows = Math.round(height / pitch);
  const side = (width - columns * pitch + divider) / 2, bottom = (height - rows * pitch + divider) / 2;
  return { cell, divider, pitch, columns, rows, side, bottom };
}
