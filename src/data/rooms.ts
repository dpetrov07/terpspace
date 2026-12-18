import index from "../../public/room-data/index.json";
import { furniture } from "./furniture";
import type { Room } from "./room";
import { createIllustrativeLayouts, type FurnitureLayout } from "./buildings/pyon-chen/layouts";
import { fromPyonChenCatalog } from "./buildings/pyon-chen/rooms";
import { fromGeneratedCatalog } from "./buildings/johnson-whittle/rooms";
import { normalizeRoomGeometry } from "./normalize-room-geometry";

export const residenceHalls = index.buildings;
export const roomIndex = residenceHalls.flatMap((hall) => hall.rooms);
type Catalog = { families: Record<string, any>; rooms: Array<{ id: string; family: string; openings: any[]; reportedArea?: any; attachedRoomNumbers?: string[]; notes: any }> };
const catalogs = new Map<string, Promise<Catalog>>();
const resolved = new Map<string, { room: Room; layouts: FurnitureLayout[] }>();

export type Hall = typeof residenceHalls[number];

function loadCatalog(buildingId: string) {
  let catalog = catalogs.get(buildingId);
  if (!catalog) {
    catalog = fetch(`/room-data/${buildingId}.json`).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${buildingId} rooms`);
      return response.json() as Promise<Catalog>;
    });
    catalogs.set(buildingId, catalog);
  }
  return catalog;
}

export function roomTypeLabel(room: Room) {
  const beds = room.defaultLayout.furniture.filter(item => furniture[item.furnitureId].category === "bed").length;
  const occupancy = room.intendedOccupancy ?? (beds || ((room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1));
  return occupancy === 2 ? "Double Room" : "Single Room";
}

export async function representativeRooms(hall: Hall) {
  const { rooms } = await loadCatalog(hall.id);
  const counts = new Map<string, number>();
  for (const room of rooms) counts.set(room.family, (counts.get(room.family) ?? 0) + 1);
  const common = [...rooms].sort((a, b) =>
    counts.get(b.family)! - counts.get(a.family)! || Number(b.id === hall.featuredRoomId) - Number(a.id === hall.featuredRoomId));
  const examples = new Map<number, string>();
  for (const room of common) {
    const area = room.reportedArea?.squareFeet;
    const size = room.notes.intendedOccupancy ?? (area ? (area >= 190 ? 2 : 1) : undefined);
    if (size && !examples.has(size)) examples.set(size, room.id);
  }
  return [examples.get(2), examples.get(1)].filter((id): id is string => Boolean(id));
}

export async function loadRoom(roomId: string) {
  const item = roomIndex.find((candidate) => candidate.id === roomId);
  if (!item) throw new Error(`Unknown room: ${roomId}`);
  const hall = residenceHalls.find((hall) => hall.rooms.some((candidate) => candidate.id === roomId))!;
  const buildingId = hall.id;
  if (resolved.has(roomId)) return resolved.get(roomId)!;
  const data = await loadCatalog(buildingId);
  const entry = data.rooms.find((room) => room.id === roomId)!;
  const family = data.families[entry.family];
  const geometry = { ...family, openings: entry.openings, reportedArea: entry.reportedArea,
    attachedSpaces: entry.attachedRoomNumbers ? family.attachedSpaces?.map((space: any, index: number) => ({ ...space, roomNumber: entry.attachedRoomNumbers![index] })) : family.attachedSpaces };
  const room = normalizeRoomGeometry(buildingId === "pyon-chen"
    ? fromPyonChenCatalog({ geometry, notes: entry.notes })
    : fromGeneratedCatalog({ geometry, notes: entry.notes }, buildingId, hall.name));
  const illustrative = buildingId === "johnson-whittle" ? { ...room, buildingId: "pyon-chen" } : room;
  const requestedSets: 1 | 2 = (room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1;
  const fitted = buildingId === "pyon-chen" ? createIllustrativeLayouts(room)
    : buildingId === "johnson-whittle" ? createIllustrativeLayouts(illustrative, requestedSets) : [];
  const options = fitted.length || buildingId !== "johnson-whittle" ? fitted : createIllustrativeLayouts(illustrative, 1);
  const layouts = buildingId === "johnson-whittle" ? options.map((layout) => ({ ...layout,
    furniture: layout.furniture.map((item) => ({ ...item, furnitureId: item.furnitureId.replace("pyon-chen-", "johnson-whittle-") as typeof item.furnitureId })) }))
    : buildingId === "pyon-chen" ? options : [{ id: "empty", name: "Unfurnished", source: room.defaultLayout.source, furniture: [], notes: [] }];
  const result = { room: { ...room, defaultLayout: layouts[0] ? { source: layouts[0].source, furniture: layouts[0].furniture } : room.defaultLayout }, layouts };
  resolved.set(roomId, result);
  return result;
}
