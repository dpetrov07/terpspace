import { furniture } from "@/data/furniture";
import type { FurniturePlacement, Point, Room, Wall } from "@/data/room";
import { inches } from "@/data/units";

export function wallFrame(wall: Wall) {
  const x = wall.end.x - wall.start.x, z = wall.end.z - wall.start.z;
  const length = Math.hypot(x, z);
  return { length, dx: x / length, dz: z / length, rotation: (360 - Math.atan2(z, x) * 180 / Math.PI) % 360 };
}

export function mount(room: Room, wall: Wall, item: FurniturePlacement, point: Point, elevation: number) {
  const { length, dx, dz, rotation } = wallFrame(wall);
  const { length: width, height, depth } = furniture[item.furnitureId].dimensions;
  const ceiling = wall.height ?? room.height;
  if (!height || wall.kind === "allocation" || wall.render === false || width > length || height > ceiling) return;
  const offset = (point.x - wall.start.x) * dx + (point.z - wall.start.z) * dz;
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const x = clamp(offset, width / 2, length - width / 2), y = clamp(elevation, inches(4), ceiling - height);
  const openings = room.openings.filter(o => o.wallId === wall.id);
  const candidates = [[x,y]];
  for (const o of openings) {
    const gap = (o.width + width) / 2 + inches(1);
    candidates.push([o.offset - gap, y], [o.offset + gap, y], [x, o.bottom + o.height + inches(1)], [x, o.bottom - height - inches(1)]);
  }
  const distance = ([u,v]: number[]) => Math.hypot(u - x, v - y);
  const fit = candidates.sort((a,b) => distance(a) - distance(b)).find(([u,v]) =>
    u >= width / 2 && u <= length - width / 2 && v >= inches(4) && v + height <= ceiling + 1e-6 &&
    !openings.some(o => Math.abs(o.offset - u) < (o.width + width) / 2 + inches(.9) &&
      v < o.bottom + o.height + inches(.9) && v + height > o.bottom - inches(.9)));
  if (!fit) return;
  return { ...item, wallId: wall.id, rotation, elevation: fit[1],
    x: wall.start.x + dx * fit[0] - dz * depth / 2, z: wall.start.z + dz * fit[0] + dx * depth / 2 };
}

export function mounted(room: Room, item: FurniturePlacement) {
  const wall = [...room.walls, ...room.interiorWalls ?? []].find(w => w.id === item.wallId);
  const fit = wall && mount(room, wall, item, item, item.elevation ?? 0);
  return !!fit && fit.rotation === item.rotation && Math.hypot(fit.x - item.x, fit.z - item.z, fit.elevation - (item.elevation ?? 0)) < 1e-6;
}
