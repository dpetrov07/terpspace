import type { Room, SourceInfo, PlanGeometry } from "../../room";
import { inches } from "../../units";

export function fromGeneratedCatalog({ geometry, notes }: { geometry: PlanGeometry; notes: any }, buildingId: string, buildingName: string): Room {
  const source: SourceInfo = { status: "estimated", reference: `${notes.pdf}, room ${notes.room}`, description: notes.boundaryNotes };
  const placeholder: SourceInfo = { status: "placeholder", description: notes.limitations };
  return {
    id: `${buildingId}-${notes.room}-outline`, buildingId, floor: notes.room[0],
    name: `${buildingName.replace(/ Hall$/, "")} · Room ${notes.room}`, description: notes.description,
    plan: { pdf: notes.pdf, roomNumber: notes.room },
    roomUse: { status: "likely-bedroom", reviewedAt: "2026-12-07 automated plan screening", evidence: ["PDF corridor door, window, and entry-side closet partitions"], warnings: ["Automatic plan screening; exact use and closet construction need review"] },
    overlayReview: "pending", height: inches(96), walls: geometry.walls,
    interiorWalls: "interiorWalls" in geometry ? geometry.interiorWalls?.map((wall) => ({ ...wall, kind: "interior" as const })) : undefined,
    sources: { footprint: source, height: placeholder, wallThickness: placeholder },
    openings: geometry.openings.map((opening) => ({ ...opening, kind: opening.kind as "door" | "window", planSource: source, verticalSource: placeholder })),
    fixtures: geometry.fixtures.map((fixture) => ({ ...fixture, front: "front" in fixture ? fixture.front as "x+" | "x-" | "z+" | "z-" : undefined, source })),
    attachedSpaces: geometry.attachedSpaces?.map((space) => ({ ...space,
      fixtures: space.fixtures.map((fixture) => ({ ...fixture, source })),
      source: { ...source, description: space.notes || notes.boundaryNotes },
      reportedArea: space.reportedArea ? { squareFeet: space.reportedArea.squareFeet,
        source: { status: "reported" as const, reference: space.reportedArea.reference, description: space.reportedArea.areaBasis } } : undefined,
    })),
    reportedArea: geometry.reportedArea ? { squareFeet: geometry.reportedArea.squareFeet,
      source: { status: "reported", reference: geometry.reportedArea.reference, description: geometry.reportedArea.areaBasis } } : undefined,
    defaultLayout: { source: placeholder, furniture: [] },
  };
}
