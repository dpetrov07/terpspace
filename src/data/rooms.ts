import { exactRooms, readRoom, residenceHalls } from "@catalog";
export { residenceHalls, exactRooms, representativeRooms } from "@catalog";
import { furniture } from "./furniture";
import type { Room } from "./room";
import { createIllustrativeLayouts, type FurnitureLayout } from "./buildings/pyon-chen/layouts";

export const roomIndex = residenceHalls.flatMap((hall) => hall.rooms);
const resolved = new Map<string, { room: Room; layouts: FurnitureLayout[] }>();

export function roomTypeLabel(room: Room) {
  const beds = room.defaultLayout.furniture.filter(item => furniture[item.furnitureId].category === "bed").length;
  const occupancy = room.intendedOccupancy ?? (beds || ((room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1));
  return occupancy === 2 ? "Double Room" : "Single Room";
}

export async function loadRoom(roomId: string) {
  const item = roomIndex.find((candidate) => candidate.id === roomId);
  if (!item) throw new Error(`Unknown room: ${roomId}`);
  const hall = residenceHalls.find((hall) => hall.rooms.some((candidate) => candidate.id === roomId))!;
  const buildingId = hall.id;
  if (resolved.has(roomId)) return resolved.get(roomId)!;
  const room = await readRoom(buildingId, roomId);
  const illustrative = buildingId === "johnson-whittle" ? { ...room, buildingId: "pyon-chen" } : room;
  const requestedSets: 1 | 2 = (room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1;
  const fitted = buildingId === "pyon-chen" ? createIllustrativeLayouts(room)
    : buildingId === "johnson-whittle" ? createIllustrativeLayouts(illustrative, requestedSets) : [];
  const options = fitted.length || buildingId !== "johnson-whittle" ? fitted : createIllustrativeLayouts(illustrative, 1);
  const arrangements = buildingId === "johnson-whittle" ? options.map((layout) => ({ ...layout,
    furniture: layout.furniture.map((item) => ({ ...item, furnitureId: item.furnitureId.replace("pyon-chen-", "johnson-whittle-") as typeof item.furnitureId })) }))
    : buildingId === "pyon-chen" ? options : [{ id: "empty", name: "Unfurnished", source: room.defaultLayout.source, furniture: [], notes: [] }];
  const layouts = exactRooms ? arrangements : arrangements.slice(0, 1);
  const result = { room: { ...room, defaultLayout: layouts[0] ? { source: layouts[0].source, furniture: layouts[0].furniture } : room.defaultLayout }, layouts };
  resolved.set(roomId, result);
  return result;
}
