import { defineFurniture } from "../../furniture-definition";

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

const verified = { length: "verified", depth: "verified", height: "verified" } as const;
const unknownHeight = { ...verified, height: "unknown" } as const;

export const furniture = {
  "pyon-chen-adjustable-bed": defineFurniture({
    id: "pyon-chen-adjustable-bed", buildingId: "pyon-chen", name: "Adjustable bed", category: "bed", model: "bed",
    dimensionsInches: { length: 85, depth: 39, height: 36 }, confidence: verified,
    measurementsInches: { maxUnderBedClearance: 30, supportHeight: 30, illustratedMattressThickness: 6 },
    mattressId: "pyon-chen-xl-mattress",
    specifications: [
      { sourceId: "hall", section: "Single Bed / Adjustable Bed Frame", dimensionsInches: { length: 85, depth: 39, height: 36 }, measurementsInches: { maxUnderBedClearance: 30 } },
      { sourceId: "diagram", section: "Adjustable Lifted Bed", dimensionsInches: { length: 85, depth: 39, height: 36 }, measurementsInches: { depictedMattressBase: 30, depictedMattressThickness: 6 } },
    ],
    notes: [
      "The webpage and lifted-bed diagram list the same frame dimensions.",
      "The model illustrates the raised 30-inch setting. Actual bed setting and room assignment are unknown.",
      "The 6-inch mattress thickness is specific to the lifted-bed illustration; it does not verify the thickness of every supplied XL mattress.",
    ],
  }),
  "pyon-chen-xl-mattress": defineFurniture({
    id: "pyon-chen-xl-mattress", buildingId: "pyon-chen", name: "XL twin mattress", category: "mattress",
    dimensionsInches: { length: 80, depth: 36, height: null }, confidence: unknownHeight,
    specifications: [{ sourceId: "hall", section: "Single Bed / XL Twin mattress", dimensionsInches: { length: 80, depth: 36, height: null } }],
    notes: ["General mattress thickness is not published on the webpage; the lifted-bed diagram's 6-inch callout is stored with that bed illustration only."],
  }),
  "pyon-chen-desk": defineFurniture({
    id: "pyon-chen-desk", buildingId: "pyon-chen", name: "Desk with hutch", category: "desk", model: "desk",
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
  "pyon-chen-chair": defineFurniture({
    id: "pyon-chen-chair", buildingId: "pyon-chen", name: "Desk chair", category: "chair", model: "chair",
    dimensionsInches: { length: 19, depth: 21, height: 32 },
    measurementsInches: { seatHeight: 18 },
    confidence: { length: "unknown", depth: "unknown", height: "unknown" },
    specifications: [{ sourceId: "hall", section: "Desk Chair" }],
    notes: ["Dimensions estimated from the room photographs relative to the 30-inch worktop."],
  }),
  "pyon-chen-dresser": defineFurniture({
    id: "pyon-chen-dresser", buildingId: "pyon-chen", name: "4-drawer dresser", category: "dresser", model: "dresser",
    dimensionsInches: { length: 30, depth: 24, height: 39 }, confidence: verified,
    specifications: [
      { sourceId: "hall", section: "4-Drawer Dresser", dimensionsInches: { length: 30, depth: 24, height: 39 } },
      { sourceId: "diagram", section: "4 Drawer Dresser", dimensionsInches: { length: 30, depth: 24, height: 39 } },
    ],
    notes: ["Sources agree on overall dimensions. Drawer/handle details and assignment to a specific room remain unverified."],
  }),
};

export type FurnitureId = keyof typeof furniture;
