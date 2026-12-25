import { defineFurniture } from "../furniture-definition";
import { traditionalFurniture } from "./traditional";

const finish = { wall: "#f2f0e7", tile: "cream" as const, baseboard: "#9d9789", blocks: false };
export const suiteHalls: Record<string, typeof finish> = { oakland: finish, "prince-frederick": finish };

const sourceId = "https://drf.umd.edu/sites/default/files/2025-12/oakland-prince-frederick-room-furnishings.pdf";
const shared = { buildingId: "suite", confidence: { length: "verified", depth: "verified", height: "verified" } } as const;
export const suiteFurniture = {
  "suite-bed": defineFurniture({
    ...shared, id: "suite-bed", name: "Adjustable twin bed", category: "bed", model: "bed",
    dimensionsInches: { length: 80, depth: 39, height: 36 },
    measurementsInches: { supportHeight: 30, illustratedMattressThickness: 6, footboardHeight: 36 },
    mattressId: "suite-mattress", specifications: [{ sourceId, section: "Adjustable Lifted Bed" }],
    notes: ["The hall listings specify an 80-inch frame. The shared drawing shows 85 inches. Lower settings are estimates."],
  }),
  "suite-mattress": { ...traditionalFurniture["traditional-mattress"], id: "suite-mattress", buildingId: "suite",
    specifications: [{ sourceId: "https://drf.umd.edu/facilities/residence-halls-communities/oakland-hall", section: "Twin mattress" }] },
  "suite-desk": { ...traditionalFurniture["traditional-desk"], id: "suite-desk", buildingId: "suite",
    specifications: [{ sourceId, section: "Desk + Study Carrel" }], notes: [] },
  "suite-chair": { ...traditionalFurniture["traditional-chair"], id: "suite-chair", buildingId: "suite" },
  "suite-dresser": defineFurniture({
    ...shared, id: "suite-dresser", name: "Three-drawer dresser", category: "dresser", model: "dresser",
    dimensionsInches: { length: 32, depth: 26, height: 30 },
    specifications: [{ sourceId, section: "3 Drawer Dresser" }], notes: [],
  }),
};
