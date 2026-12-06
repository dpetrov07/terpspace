import { furniture as pyonChenFurniture } from "./buildings/pyon-chen/furniture";

export const furniture = { ...pyonChenFurniture };
export type FurnitureId = keyof typeof furniture;
export type { FurnitureDefinition } from "./furniture-definition";
