import { furniture as pyonChenFurniture } from "./buildings/pyon-chen/furniture";
import { furniture as johnsonWhittleFurniture } from "./buildings/johnson-whittle/furniture";
import { products } from "./products";

export const furniture = { ...pyonChenFurniture, ...johnsonWhittleFurniture, ...products };
export type FurnitureId = keyof typeof furniture;
export type { FurnitureDefinition } from "./furniture-definition";
