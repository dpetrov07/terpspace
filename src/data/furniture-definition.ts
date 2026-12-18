import { inches } from "./units";

type Confidence = "verified" | "conflicting" | "unknown";
type Dimensions = { length: number; depth: number; height: number | null };
type Specification = {
  sourceId: string;
  section: string;
  dimensionsInches?: Dimensions;
  measurementsInches?: Record<string, number>;
};

export type FurnitureDefinition = {
  id: string;
  buildingId: string;
  name: string;
  category: "bed" | "bunk-bed" | "mattress" | "desk" | "dresser" | "chair" | "bedding" | "wall-art" | "rug";
  model?: "bed" | "chair" | "desk" | "dresser";
  dimensions: Dimensions;
  confidence: { length: Confidence; depth: Confidence; height: Confidence };
  original: { unit: "in"; dimensions: Dimensions; measurements: Record<string, number> };
  measurements: Record<string, number>;
  specifications: Specification[];
  mattressId?: string;
  mattressCount?: number;
  notes: string[];
};

// "Verified" means checked against the publication, not measured in an assigned room.
export function defineFurniture(input: Omit<FurnitureDefinition, "dimensions" | "original" | "measurements"> & {
  dimensionsInches: Dimensions;
  measurementsInches?: Record<string, number>;
}): FurnitureDefinition {
  const { dimensionsInches: d, measurementsInches = {}, ...definition } = input;
  return {
    ...definition,
    dimensions: { length: inches(d.length), depth: inches(d.depth), height: d.height === null ? null : inches(d.height) },
    measurements: Object.fromEntries(Object.entries(measurementsInches).map(([key, value]) => [key, inches(value)])),
    original: { unit: "in", dimensions: d, measurements: measurementsInches },
  };
}
