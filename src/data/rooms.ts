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
  // The two bedrooms face opposite sides of the counter wall. Keep the aisles
  // to the adjoining closets clear by placing the second desk on the entry wall.
  const counter = room.fixtures.find(f => f.kind === "counter");
  const opposite = room.attachedSpaces?.find(s => s.kind === "bedroom")?.fixtures.find(f => f.kind === "counter");
  if (counter && opposite && room.buildingId === "prince-frederick") {
    const items = ([
      ["bed", 1, -64.4, -53.9, 0], ["desk", 1, -2.9, -73.4, 0], ["dresser", 1, 34.6, -73.4, 0], ["chair", 1, -2.9, -49.9, 180],
      ["bed", 2, -64.4, 12.5, 180], ["desk", 2, 91.4, -9.5, 270], ["dresser", 2, 91.4, -47, 270], ["chair", 2, 67.9, -9.5, 90],
    ] as const).map(([kind, index, x, z, rotation]) => ({
      id: `${kind === "chair" ? "chair-desk" : kind}-${index}`, furnitureId: `suite-${kind}` as const,
      x: counter.x + inches(x), z: counter.z + counter.depth / 2 + inches(z - 59.1), rotation,
      ...(kind === "bed" ? { bedHeight: "low" as const } : {}),
    }));
    const axis = counter.z + counter.depth / 2 + opposite.z - opposite.depth / 2;
    return [{ id: "two-sets", name: "Two furnished bedrooms · illustrative", notes: [],
      source: { status: "estimated", description: "Illustrative arrangement around the built-in counters." },
      furniture: [...items, ...items.map(item => ({ ...item, id: item.id + "-companion", z: axis - item.z, rotation: (540 - item.rotation) % 360 }))] }];
  }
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
