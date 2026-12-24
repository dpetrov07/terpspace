import { exactRooms, readRoom, residenceHalls } from "@catalog";
export { residenceHalls, exactRooms, representativeRooms } from "@catalog";
import { traditionalLayout } from "./buildings/traditional-layout";
import { furniture, furniturePresets } from "./furniture";
import type { Room } from "./room";
import { roomBounds } from "./room-geometry";
import { inches } from "./units";
import { createIllustrativeLayouts, validateFurnitureLayout, type FurnitureLayout } from "./buildings/pyon-chen/layouts";

export const roomIndex = residenceHalls.flatMap((hall) => hall.rooms);
const resolved = new Map<string, { room: Room; layouts: FurnitureLayout[] }>();

export function roomTypeLabel(room: Room) {
  const beds = room.defaultLayout.furniture.filter(item => furniture[item.furnitureId].category === "bed").length;
  const occupancy = room.intendedOccupancy ?? (beds || ((room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1));
  return occupancy === 2 ? "Double Room" : "Single Room";
}

function representativeLayout(room: Room): FurnitureLayout[] {
  const fit = (bedroom: Room) => createIllustrativeLayouts(bedroom).find(layout =>
    layout.furniture.filter(item => furniture[item.furnitureId].category === "bed").length === room.intendedOccupancy);
  const bedroom = ({ walls, fixtures }: Pick<Room, "walls" | "fixtures">): Room => ({
    ...room, walls, fixtures, attachedSpaces: undefined, interiorWalls: undefined,
    openings: room.openings.filter(opening => walls.some(wall => wall.id === opening.wallId))
      .map(opening => opening.id === "door-companion" ? { ...opening, id: "door" } : opening),
  });
  const main = fit(bedroom(room));
  if (!main) return [];
  const companion = room.attachedSpaces?.find(space => space.kind === "bedroom");
  if (!companion) return [main];
  const other = bedroom(companion);
  const axis = roomBounds(bedroom(room)).centerX + roomBounds(other).centerX;
  const mirrored = main.furniture.map(item => ({ ...item, x: axis - item.x, rotation: (360 - item.rotation) % 360 }));
  const companionFurniture = fitMirroredLayout(other, mirrored) ?? fit(other)?.furniture;
  return companionFurniture ? [{ ...main, name: "Two furnished bedrooms · illustrative", furniture: [
    ...main.furniture, ...companionFurniture.map(item => ({ ...item, id: `${item.id}-companion` })),
  ] }] : [];
}

function fitMirroredLayout(room: Room, items: Room["defaultLayout"]["furniture"]) {
  if (!validateFurnitureLayout(room, items).length) return items;
  const blocked = items.filter(item => validateFurnitureLayout(room, [item]).length);
  if (blocked.length !== 1) return;
  const [item] = blocked;
  const b = roomBounds(room);
  let closest = Infinity;
  let result: typeof items | undefined;
  for (let x = b.centerX - b.width / 2; x < b.centerX + b.width / 2; x += inches(2)) {
    for (let z = b.centerZ - b.depth / 2; z < b.centerZ + b.depth / 2; z += inches(2)) {
      const distance = Math.hypot(x - item.x, z - item.z);
      if (distance >= closest) continue;
      const moved = items.map(piece => piece === item ? { ...piece, x, z } : piece);
      if (validateFurnitureLayout(room, moved).length) continue;
      closest = distance;
      result = moved;
    }
  }
  return result;
}

export async function loadRoom(roomId: string) {
  const item = roomIndex.find((candidate) => candidate.id === roomId);
  if (!item) throw new Error(`Unknown room: ${roomId}`);
  const hall = residenceHalls.find((hall) => hall.rooms.some((candidate) => candidate.id === roomId))!;
  const buildingId = hall.id;
  if (resolved.has(roomId)) return resolved.get(roomId)!;
  const room = await readRoom(buildingId, roomId);
  const preset = furniturePresets[buildingId];
  let layouts = preset?.layout === "standard" ? [traditionalLayout(room)] : preset ? representativeLayout(room) : [];
  if (buildingId === "pyon-chen") layouts = createIllustrativeLayouts(room);
  if (buildingId === "johnson-whittle") {
    const illustrative = { ...room, buildingId: "pyon-chen" };
    const requestedSets = (room.reportedArea?.squareFeet ?? 0) >= 190 ? 2 : 1;
    const fitted = createIllustrativeLayouts(illustrative, requestedSets);
    layouts = (fitted.length ? fitted : createIllustrativeLayouts(illustrative, 1)).map(layout => ({ ...layout,
      furniture: layout.furniture.map(item => ({ ...item,
        furnitureId: item.furnitureId.replace("pyon-chen-", "johnson-whittle-") as typeof item.furnitureId,
      })),
    }));
  }
  if (!exactRooms) layouts = layouts.slice(0, 1);
  const result = { room: { ...room, defaultLayout: layouts[0] ? { source: layouts[0].source, furniture: layouts[0].furniture } : room.defaultLayout }, layouts };
  resolved.set(roomId, result);
  return result;
}
