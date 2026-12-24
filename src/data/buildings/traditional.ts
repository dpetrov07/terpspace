import { defineFurniture } from "../furniture-definition";

// The four hall listings link to UMD's standard room furnishings sheet.
const traditional = { wall: "#f5f2e9", baseboard: "#414344", tile: "#e1e2df", blocks: true };
export const traditionalHalls: Record<string, typeof traditional> = {
  centreville: traditional,
  easton: { ...traditional, wall: "#f6f3e9", baseboard: "#827a6b", tile: "#e6e5df" },
  hagerstown: { ...traditional, wall: "#f2efe6", tile: "#dcdfde" },
  cumberland: { ...traditional, wall: "#f5f1e5", baseboard: "#68665f", tile: "#e3e4df" },
};

const confidence = { length: "verified", depth: "verified", height: "verified" } as const;
const sourceId = "https://drf.umd.edu/sites/default/files/2025-12/room-furnishings-standard.pdf";
const shared = { buildingId: "traditional", confidence };
export const traditionalFurniture = {
  "traditional-bed": defineFurniture({
    ...shared, id: "traditional-bed", name: "Oak twin bed", category: "bed", model: "bed",
    dimensionsInches: { length: 81, depth: 40, height: 38 },
    measurementsInches: { supportHeight: 30, illustratedMattressThickness: 6, footboardHeight: 23 },
    mattressId: "traditional-mattress", specifications: [{ sourceId, section: "Single bed" }],
    notes: ["The low setting gives 11 inches of clearance. Higher positions and the 6-inch mattress thickness are estimates."],
  }),
  "traditional-mattress": defineFurniture({
    ...shared, id: "traditional-mattress", name: "Twin mattress", category: "mattress",
    dimensionsInches: { length: 75, depth: 36, height: null }, confidence: { ...confidence, height: "unknown" },
    specifications: [{ sourceId, section: "Single bed" }], notes: [],
  }),
  "traditional-desk": defineFurniture({
    ...shared, id: "traditional-desk", name: "Oak desk with hutch", category: "desk", model: "desk",
    dimensionsInches: { length: 42, depth: 26, height: 56 },
    measurementsInches: { worktopHeight: 30, hutchHeight: 26, hutchDepth: 12 },
    specifications: [{ sourceId, section: "Desk + Study Carrel" }], notes: ["The 12-inch shelf depth is estimated."],
  }),
  "traditional-dresser": defineFurniture({
    ...shared, id: "traditional-dresser", name: "Five-drawer dresser", category: "dresser", model: "dresser",
    dimensionsInches: { length: 28, depth: 20, height: 47 },
    specifications: [{ sourceId, section: "5 Drawer Dresser" }], notes: [],
  }),
  "traditional-chair": defineFurniture({
    ...shared, id: "traditional-chair", name: "Upholstered oak chair", category: "chair", model: "chair",
    dimensionsInches: { length: 19, depth: 21, height: 32 }, measurementsInches: { seatHeight: 18 },
    confidence: { length: "unknown", depth: "unknown", height: "unknown" },
    specifications: [], notes: ["Estimated from the photographs relative to the worktop."],
  }),
};
