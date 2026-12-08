import type { Room, SourceInfo } from "../../room";
import { inches } from "../../units";
import { pyonChenReferenceRoom } from "./reference-room";
import { roomCatalog } from "../../generated/room-catalog";
import { createIllustrativeLayouts, type FurnitureLayout } from "./layouts";
import { normalizeRoomGeometry } from "../../normalize-room-geometry";

function fromCatalog(entry: typeof roomCatalog[number]): Room {
  const { geometry, notes: trace } = entry;
  const plan = { pdf: trace.pdf, roomNumber: trace.roomLabel };
  if (trace.roomLabel === "2136" && trace.pdf === "floor_plans/pyonchen2.pdf") {
    return { ...pyonChenReferenceRoom, description: trace.description, plan, roomUse: trace.roomUse, overlayReview: trace.overlayReview,
      intendedOccupancy: "intendedOccupancy" in trace ? trace.intendedOccupancy as 1 | 2 : undefined };
  }
  const planSource: SourceInfo = {
    status: "estimated", reference: `${trace.pdf}, page 1, drawing ${trace.drawing}, room ${trace.roomLabel}`,
    description: trace.boundaryNotes,
  };
  const verticalSource: SourceInfo = { status: "placeholder", description: trace.limitations };
  return {
    buildingId: "pyon-chen", floor: trace.roomLabel[0], id: `pyon-chen-${trace.roomLabel}-outline`, name: `Pyon-Chen · Room ${trace.roomLabel}`, description: trace.description, plan, roomUse: trace.roomUse, overlayReview: trace.overlayReview,
    intendedOccupancy: "intendedOccupancy" in trace ? trace.intendedOccupancy as 1 | 2 : undefined,
    height: inches(96), walls: geometry.walls,
    sources: {
      footprint: planSource, height: verticalSource,
      wallThickness: { status: "placeholder", description: "Uniform 3-inch visualization thickness; wall-face positions come from vectors but thicknesses have not been measured for this sample." },
    },
    openings: geometry.openings.map((opening) => ({ ...opening, planSource, verticalSource })),
    fixtures: geometry.fixtures.map((fixture) => ({ ...fixture, source: planSource })),
    attachedSpaces: geometry.attachedSpaces?.map((space) => ({
      ...space,
      fixtures: space.fixtures.map((fixture) => ({ ...fixture, source: { status: "estimated" as const, reference: planSource.reference, description: "Plan symbol footprint; vertical appearance is schematic." } })),
      source: { status: "estimated" as const, reference: planSource.reference, description: space.notes ?? "Attached space traced from the floor plan." },
      reportedArea: space.reportedArea ? { squareFeet: space.reportedArea.squareFeet,
        source: { status: "reported" as const, reference: space.reportedArea.reference, description: `${space.reportedArea.provenance} ${space.reportedArea.areaBasis}` } } : undefined,
    })),
    defaultLayout: { source: { status: "placeholder", description: "No furnished plan is available. Furniture configuration, quantities and occupancy are unassigned." }, furniture: [] },
    reportedArea: geometry.reportedArea ? {
      squareFeet: geometry.reportedArea.squareFeet,
      source: { status: "reported", reference: geometry.reportedArea.reference, description: `${geometry.reportedArea.provenance} ${geometry.reportedArea.areaBasis}` },
    } : undefined,
  };
}

export const layoutsByRoom: Record<string, FurnitureLayout[]> = {};
export const rooms: Room[] = roomCatalog.map(fromCatalog).map(normalizeRoomGeometry).map((room) => {
  const layouts = createIllustrativeLayouts(room);
  layoutsByRoom[room.id] = layouts;
  return { ...room, defaultLayout: { source: layouts[0].source, furniture: layouts[0].furniture } };
});
