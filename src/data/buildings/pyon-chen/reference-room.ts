import type { Room, SourceInfo, PlanGeometry } from "../../room";
import { inches } from "../../units";

const planReference = "floor_plans/pyon-chen/pdfs/pyonchen2.pdf, page 1, drawing 434_2, room 2136";
const planSource: SourceInfo = {
  status: "estimated",
  reference: planReference,
  description: "Vector wall faces and graphic 0–30 ft scale bar. Includes the two drawn partition strips. This is a scale-based estimate, not a survey. Occupancy is unconfirmed.",
};
const verticalSource: SourceInfo = {
  status: "placeholder",
  description: "Ceiling, door/window heights, and window sill retained from the prototype; not specified in these floor plans.",
};
const storageSource: SourceInfo = {
  status: "estimated",
  reference: planReference,
  description: "Two apparent storage/wardrobe footprints traced near the entrance. Purpose, usable dimensions, and height need confirmation; only floor footprints are shown.",
};

export function pyonChenReferenceRoom(geometry: PlanGeometry): Room { return {
  id: "pyon-chen-2136-outline",
  buildingId: "pyon-chen",
  floor: "2",
  name: "Pyon-Chen · Room 2136 outline",
  height: inches(96),
  walls: geometry.walls,
  sources: {
    footprint: planSource,
    height: verticalSource,
    wallThickness: { status: "estimated", reference: planReference, description: "Wall-face separations estimated from vectors. Storage partition heights remain unknown and are not extruded." },
  },
  openings: geometry.openings.map((opening) => ({ ...opening, planSource, verticalSource })),
  fixtures: geometry.fixtures.map((fixture) => ({ ...fixture, source: storageSource })),
  reportedArea: geometry.reportedArea ? {
    squareFeet: geometry.reportedArea.squareFeet,
    source: { status: "reported", reference: geometry.reportedArea.reference, description: geometry.reportedArea.provenance + " " + geometry.reportedArea.areaBasis },
  } : undefined,
  defaultLayout: {
    source: { status: "placeholder", description: "Illustrative layouts are attached separately by the room catalog; no official arrangement is known." },
    furniture: [],
  },
}; }
