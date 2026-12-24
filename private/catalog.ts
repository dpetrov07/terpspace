import { fromPyonChenCatalog } from "@/data/buildings/pyon-chen/rooms";
import { fromGeneratedCatalog } from "@/data/buildings/johnson-whittle/rooms";
import * as publicCatalog from "@/data/examples";
import { normalizeRoomGeometry } from "@/data/normalize-room-geometry";

export const exactRooms = true;
const privateHalls: typeof publicCatalog.residenceHalls = require("./room-data/index.json").buildings;
const publicHalls = publicCatalog.residenceHalls.filter(hall => !privateHalls.some(item => item.id === hall.id));
export const residenceHalls = [...privateHalls, ...publicHalls];
type Hall = typeof residenceHalls[number];
type Catalog = { families: Record<string, any>; rooms: Array<{ id: string; family: string; openings: any[]; reportedArea?: any; attachedRoomNumbers?: string[]; notes: any }> };

async function loadCatalog(buildingId: string): Promise<Catalog> {
  return (await import(`./room-data/${buildingId}.json`)).default;
}

export async function representativeRooms(hall: Hall) {
  if (publicHalls.includes(hall)) return publicCatalog.representativeRooms(hall);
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

export async function readRoom(buildingId: string, roomId: string) {
  const hall = residenceHalls.find(h => h.id === buildingId)!;
  if (publicHalls.includes(hall)) return publicCatalog.readRoom(buildingId, roomId);
  const data = await loadCatalog(buildingId);
  const entry = data.rooms.find((room) => room.id === roomId)!;
  const family = data.families[entry.family];
  const geometry = { ...family, openings: entry.openings, reportedArea: entry.reportedArea,
    attachedSpaces: entry.attachedRoomNumbers ? family.attachedSpaces?.map((space: any, index: number) => ({ ...space, roomNumber: entry.attachedRoomNumbers![index] })) : family.attachedSpaces };
  return normalizeRoomGeometry(buildingId === "pyon-chen"
    ? fromPyonChenCatalog({ geometry, notes: entry.notes })
    : fromGeneratedCatalog({ geometry, notes: entry.notes }, buildingId, hall.name));
}
