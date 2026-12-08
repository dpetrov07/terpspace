import { furniture as pyonChenFurniture } from "./buildings/pyon-chen/furniture";
import { furniture as johnsonWhittleFurniture } from "./buildings/johnson-whittle/furniture";

export const furniture = { ...pyonChenFurniture, ...johnsonWhittleFurniture };
export type FurnitureId = keyof typeof furniture;
export type { FurnitureDefinition } from "./furniture-definition";
