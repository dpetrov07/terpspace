import type { Room, FurniturePlacement } from "../room";
import { validateFurnitureLayout, type FurnitureLayout } from "./pyon-chen/layouts";
import { roomBounds } from "../room-geometry";
import { inches } from "../units";
import { traditionalFurniture } from "./traditional";

const bed = traditionalFurniture["traditional-bed"].original.dimensions;
const worktop = traditionalFurniture["traditional-desk"].original.dimensions;
const chest = traditionalFurniture["traditional-dresser"].original.dimensions;

// Measurements from the window end. All four traces face the entry at +z.
export function traditionalLayout(room: Room): FurnitureLayout {
  const bounds = roomBounds(room);
  const width = bounds.width / inches(1);
  const items: FurniturePlacement[] = [];
  const add = (kind: "desk" | "chair" | "bed" | "dresser", side: number, x: number, z: number, rotation: number) => {
    items.push({ id: kind === "chair" ? `chair-desk-${side}` : `${kind}-${side}`, furnitureId: `traditional-${kind}`,
      x: bounds.centerX - bounds.width / 2 + inches(x), z: bounds.centerZ - bounds.depth / 2 + inches(z), rotation,
      ...(kind === "bed" ? { bedHeight: "low" as const } : {}) });
  };
  const desk = (side: number, z: number) => {
    const inset = worktop.depth / 2 + .5;
    add("desk", side, side === 1 ? inset : width - inset, z, side === 1 ? 90 : 270);
    const chair = width < 100 ? 26.5 : 37.5;
    add("chair", side, side === 1 ? chair : width - chair, z, side === 1 ? 270 : 90);
  };
  if (room.intendedOccupancy === 2) {
    const compact = bounds.depth < inches(190);
    const backZ = bounds.centerZ - bounds.depth / 2;
    const hvac = Math.max(0, ...room.fixtures.filter(f => f.kind === "hvac")
      .map(f => (f.z + f.depth / 2 - backZ) / inches(1)));
    if (compact) {
      const left = room.fixtures.find(f => !f.kind)!.x > bounds.centerX;
      const side = left ? 1 : 2;
      const x = (inset: number) => left ? inset : width - inset;
      const sideX = bounds.centerX + (left ? -1 : 1) * bounds.width / 2;
      const back = room.walls.find(w => w.start.x === w.end.x && Math.abs(w.start.x - sideX) < .001);
      const step = Math.max(hvac, back ? (Math.min(back.start.z, back.end.z) - backZ) / inches(1) : 0);
      const rear = step + .5;
      add("bed", side, x(bed.depth / 2 + .5), rear + bed.length / 2, 90);
      add("bed", 3 - side, x(width - bed.length / 2 - .5), rear + bed.depth / 2, left ? 0 : 180);
      desk(side, rear + bed.length + worktop.length / 2 + .5);
      desk(3 - side, rear + bed.depth + worktop.length / 2);
      const firstChest = rear + bed.depth + worktop.length + chest.length / 2;
      add("dresser", 1, x(width - chest.depth / 2 - .5), firstChest, left ? 270 : 90);
      add("dresser", 2, x(width - chest.depth / 2 - .5), firstChest + chest.length, left ? 270 : 90);
      if (validateFurnitureLayout(room, items).length) items.length = 0;
    }
    if (!items.length) {
      for (const offsets of [[0, 0], [hvac - 2.5, 0], [0, hvac - 2.5]]) {
        items.length = 0;
        for (const side of [1, 2]) {
          const offset = offsets[side - 1];
          const left = side === 1;
          const x = (inset: number) => left ? inset : width - inset;
          const rear = offset + .5;
          add("dresser", side, x(chest.depth / 2 + .5), rear + chest.length / 2, left ? 90 : 270);
          add("bed", side, x(bed.depth / 2 + .5), rear + chest.length + bed.length / 2 + .5, 90);
          desk(side, rear + chest.length + bed.length + worktop.length / 2 + .5);
        }
        if (!validateFurnitureLayout(room, items).length) break;
      }
    }
  } else {
    const left = room.fixtures.find(fixture => !fixture.kind)!.x < bounds.centerX;
    const side = left ? 1 : 2;
    const bedX = left ? 21 : width - 21;
    add("bed", side, bedX, room.buildingId === "centreville" ? 74 : 59, 90);
    const narrow = width < 100;
    desk(3 - side, narrow ? 111.5 : 70);
    add("dresser", 3 - side, left ? width - 11 : 11, narrow ? 42 : 112, left ? 270 : 90);
  }
  return { id: "traditional", name: "Furnished room", furniture: items, notes: [],
    source: { status: "estimated", description: "Illustrative arrangement using UMD standard room furnishings." } };
}
