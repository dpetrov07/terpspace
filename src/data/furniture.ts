import { furniture as pyonChenFurniture } from "./buildings/pyon-chen/furniture";
import { furniture as johnsonWhittleFurniture } from "./buildings/johnson-whittle/furniture";
import { products } from "./products";
import { inches } from "./units";
export const furniture = { ...pyonChenFurniture, ...johnsonWhittleFurniture, ...products };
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
