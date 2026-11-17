import { inches } from "./units";

export const furnitureSources = {
  hall: {
    title: "UMD Residential Facilities · Pyon-Chen Hall",
    url: "https://drf.umd.edu/facilities/residence-halls-communities/pyon-chen-hall",
    checkedAt: "2026-11-16",
  },
  diagram: {
    title: "Pyon-Chen and Johnson-Whittle room furnishings · page 1",
    url: "https://drf.umd.edu/sites/default/files/2025-12/pyon-chen-johnson-whittle-room-furnishings.pdf",
    checkedAt: "2026-11-16",
  },
};

type Confidence = "verified" | "conflicting" | "unknown";
type Dimensions = { length: number; depth: number; height: number | null };
type Specification = {
  sourceId: keyof typeof furnitureSources;
  section: string;
  dimensionsInches?: Dimensions;
  measurementsInches?: Record<string, number>;
};

export type FurnitureDefinition = {
  id: string;
  buildingId: string;
  name: string;
  category: "bed" | "bunk-bed" | "mattress" | "desk" | "dresser";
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
function defineFurniture(input: Omit<FurnitureDefinition, "dimensions" | "original" | "measurements"> & {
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

const verified = { length: "verified", depth: "verified", height: "verified" } as const;
const unknownHeight = { ...verified, height: "unknown" } as const;

export const furniture = {
  "pyon-chen-adjustable-bed": defineFurniture({
    id: "pyon-chen-adjustable-bed", buildingId: "pyon-chen", name: "Adjustable lifted bed", category: "bed",
    dimensionsInches: { length: 85, depth: 39, height: 36 }, confidence: verified,
    measurementsInches: { maxUnderBedClearance: 30, supportHeight: 30, illustratedMattressThickness: 6 },
    mattressId: "pyon-chen-xl-mattress",
    specifications: [
      { sourceId: "hall", section: "Single Bed / Adjustable Bed Frame", dimensionsInches: { length: 85, depth: 39, height: 36 }, measurementsInches: { maxUnderBedClearance: 30 } },
      { sourceId: "diagram", section: "Adjustable Lifted Bed", dimensionsInches: { length: 85, depth: 39, height: 36 }, measurementsInches: { depictedMattressBase: 30, depictedMattressThickness: 6 } },
    ],
    notes: [
      "The webpage calls this a Single Bed; its dimensions match the PDF's Adjustable Lifted Bed, not the PDF's smaller Single Bed.",
      "The model illustrates the raised 30-inch setting. Actual bed setting and assignment to room 2136 are unknown.",
      "The 6-inch mattress thickness is specific to the lifted-bed illustration; it does not verify the thickness of every supplied XL mattress.",
    ],
  }),
  "pyon-chen-single-bed-diagram": defineFurniture({
    id: "pyon-chen-single-bed-diagram", buildingId: "pyon-chen", name: "Single bed · PDF configuration", category: "bed",
    dimensionsInches: { length: 81, depth: 40, height: 38 }, confidence: verified,
    measurementsInches: { footboardHeight: 23, supportHeight: 12, headboardAboveSupport: 26 },
    specifications: [{ sourceId: "diagram", section: "Single Bed", dimensionsInches: { length: 81, depth: 40, height: 38 }, measurementsInches: { footboardHeight: 23, lowerDatum: 12, headboardAboveDatum: 26 } }],
    notes: [
      "38 inches is the tallest headboard dimension (12 + 26); the footboard is 23 inches. Mattress thickness and mattress identity are not specified here.",
      "Do not equate this diagram with the webpage's 85 × 39 single bed or its 61-inch bunk assembly. Room applicability is unresolved.",
    ],
  }),
  "pyon-chen-bunk-bed": defineFurniture({
    id: "pyon-chen-bunk-bed", buildingId: "pyon-chen", name: "Adjustable bunk bed", category: "bunk-bed",
    dimensionsInches: { length: 81, depth: 40, height: 61 }, confidence: verified,
    measurementsInches: { bottomFrameHeight: 49, topFrameHeight: 12, underBedClearance: 11 },
    mattressId: "pyon-chen-twin-mattress",
    mattressCount: 2,
    specifications: [{ sourceId: "hall", section: "Adjustable Bunk Bed (in Double Bunked rooms)", dimensionsInches: { length: 81, depth: 40, height: 61 }, measurementsInches: { bottomFrameHeight: 49, topFrameHeight: 12, underBedClearance: 11 } }],
    notes: [
      "Webpage specifies two 36 × 75 mattresses and limits this variant to Double Bunked rooms; room 2136's configuration is unknown.",
      "49-inch bottom and 12-inch top frame heights are retained as stated, not interpreted as mattress elevations. Detailed bunk geometry is unknown; only an envelope is supported.",
      "The webpage says Bedloft is only compatible in a Double Bunked room; no loft kit dimensions are supplied.",
    ],
  }),
  "pyon-chen-xl-mattress": defineFurniture({
    id: "pyon-chen-xl-mattress", buildingId: "pyon-chen", name: "XL twin mattress", category: "mattress",
    dimensionsInches: { length: 80, depth: 36, height: null }, confidence: unknownHeight,
    specifications: [{ sourceId: "hall", section: "Single Bed / XL Twin mattress", dimensionsInches: { length: 80, depth: 36, height: null } }],
    notes: ["General mattress thickness is not published on the webpage; the lifted-bed diagram's 6-inch callout is stored with that bed illustration only."],
  }),
  "pyon-chen-twin-mattress": defineFurniture({
    id: "pyon-chen-twin-mattress", buildingId: "pyon-chen", name: "Twin mattress · bunk variant", category: "mattress",
    dimensionsInches: { length: 75, depth: 36, height: null }, confidence: unknownHeight,
    specifications: [{ sourceId: "hall", section: "Adjustable Bunk Bed / Twin mattresses (2)", dimensionsInches: { length: 75, depth: 36, height: null } }],
    notes: ["Two mattresses are listed per bunk assembly. Thickness is unknown; do not reuse the lifted-bed illustration's thickness."],
  }),
  "pyon-chen-desk": defineFurniture({
    id: "pyon-chen-desk", buildingId: "pyon-chen", name: "Desk with hutch", category: "desk",
    dimensionsInches: { length: 42, depth: 26, height: 56 },
    confidence: { length: "verified", depth: "conflicting", height: "conflicting" },
    measurementsInches: { worktopHeight: 30, hutchHeight: 26, hutchDepth: 12 },
    specifications: [
      { sourceId: "hall", section: "Desk with 1 shelf hutch", dimensionsInches: { length: 42, depth: 24, height: 53 } },
      { sourceId: "diagram", section: "Desk + Study Carrel", dimensionsInches: { length: 42, depth: 26, height: 56 }, measurementsInches: { worktopHeight: 30, hutchHeight: 26, hutchDepth: 12 } },
    ],
    notes: [
      "Conflict: webpage 42 × 24 × 53 inches; PDF 42 × 26 × 56 inches. Both source observations are retained; no source is declared authoritative.",
      "The illustrative model uses the PDF dimensions because it supplies worktop and hutch details. Confirm the actual desk before relying on fit.",
    ],
  }),
  "pyon-chen-dresser": defineFurniture({
    id: "pyon-chen-dresser", buildingId: "pyon-chen", name: "4-drawer dresser", category: "dresser",
    dimensionsInches: { length: 30, depth: 24, height: 39 }, confidence: verified,
    specifications: [
      { sourceId: "hall", section: "4-Drawer Dresser", dimensionsInches: { length: 30, depth: 24, height: 39 } },
      { sourceId: "diagram", section: "4 Drawer Dresser", dimensionsInches: { length: 30, depth: 24, height: 39 } },
    ],
    notes: ["Sources agree on overall dimensions. Drawer/handle details and assignment to a specific room remain unverified."],
  }),
};

export type FurnitureId = keyof typeof furniture;
