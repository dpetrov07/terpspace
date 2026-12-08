import type { Room, SourceInfo } from "../../room";
import { inches } from "../../units";
import { roomCatalog } from "../../generated/johnson-whittle-room-catalog";
import { createIllustrativeLayouts, type FurnitureLayout } from "../pyon-chen/layouts";
import { normalizeRoomGeometry } from "../../normalize-room-geometry";

const substitute = (id: string) => id.replace("pyon-chen-", "johnson-whittle-") as keyof typeof import("../../furniture").furniture;

export const layoutsByRoom: Record<string, FurnitureLayout[]> = {};
export const rooms: Room[] = roomCatalog.map(({ geometry, notes }): Room => {
  const source: SourceInfo = { status: "estimated", reference: `${notes.pdf}, room ${notes.room}`, description: notes.boundaryNotes };
  const placeholder: SourceInfo = { status: "placeholder", description: notes.limitations };
  return {
    id: `johnson-whittle-${notes.room}-outline`, buildingId: "johnson-whittle", floor: notes.room[0],
    name: `Johnson-Whittle · Room ${notes.room}`, description: notes.description,
    plan: { pdf: notes.pdf, roomNumber: notes.room },
    roomUse: { status: "likely-bedroom", reviewedAt: "2026-12-07 automated plan screening", evidence: ["PDF corridor door, window, and entry-side closet partitions"], warnings: ["Automatic plan screening; exact use and closet construction need review"] },
    overlayReview: "pending", height: inches(96), walls: geometry.walls,
    interiorWalls: "interiorWalls" in geometry ? geometry.interiorWalls?.map((wall) => ({ ...wall, kind: "interior" as const })) : undefined,
    sources: { footprint: source, height: placeholder, wallThickness: placeholder },
    openings: geometry.openings.map((opening) => ({ ...opening, kind: opening.kind as "door" | "window", planSource: source, verticalSource: placeholder })),
    fixtures: geometry.fixtures.map((fixture) => ({ ...fixture, front: "front" in fixture ? fixture.front as "x+" | "x-" | "z+" | "z-" : undefined, source })),
    reportedArea: geometry.reportedArea ? { squareFeet: geometry.reportedArea.squareFeet,
      source: { status: "reported", reference: geometry.reportedArea.reference, description: geometry.reportedArea.areaBasis } } : undefined,
    defaultLayout: { source: placeholder, furniture: [] },
  };
}).map(normalizeRoomGeometry).map((room) => {
  const illustrative = { ...room, buildingId: "pyon-chen" };
  const requestedSets: 1 | 2 = (room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1;
  const fitted = createIllustrativeLayouts(illustrative, requestedSets);
  const options = fitted.length ? fitted : createIllustrativeLayouts(illustrative, 1);
  const layouts = options.map((layout) => ({ ...layout, furniture: layout.furniture.map((item) => ({ ...item, furnitureId: substitute(item.furnitureId) })) }));
  layoutsByRoom[room.id] = layouts;
  return { ...room, defaultLayout: layouts[0] ? { source: layouts[0].source, furniture: layouts[0].furniture } : room.defaultLayout };
});
