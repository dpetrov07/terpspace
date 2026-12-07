import { furniture } from "@/data/furniture";
import type { FixtureFootprint, FurniturePlacement, Point, Room } from "@/data/room";
import { inches } from "@/data/units";

export type Rect = { x: number; z: number; width: number; depth: number };
const eps = 1e-6;

export function furnitureFootprint(item: FurniturePlacement): Rect {
  const d = furniture[item.furnitureId].dimensions, swap = Math.round(item.rotation / 90) % 2 !== 0;
  return { x: item.x, z: item.z, width: swap ? d.depth : d.length, depth: swap ? d.length : d.depth };
}
export function overlaps(a: Rect, b: Rect, gap = 0) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap - eps && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap - eps;
}
export function containsPoint(room: Pick<Room, "walls">, p: Point) {
  let inside = false;
  for (const { start: a, end: b } of room.walls) {
    if ((a.z > p.z) !== (b.z > p.z) && p.x < a.x + (p.z - a.z) * (b.x - a.x) / (b.z - a.z)) inside = !inside;
  }
  return inside;
}
function crossesWall(a: Point, b: Point, wall: Room["walls"][number]) {
  if (wall.kind === "allocation") return false;
  const dx = b.x - a.x, dz = b.z - a.z;
  const wx = wall.end.x - wall.start.x, wz = wall.end.z - wall.start.z;
  const cross = dx * wz - dz * wx;
  if (Math.abs(cross) < eps) return false;
  const sx = wall.start.x - a.x, sz = wall.start.z - a.z;
  const along = (sx * wz - sz * wx) / cross;
  const onWall = (sx * dz - sz * dx) / cross;
  return along > eps && along < 1 - eps && onWall > eps && onWall < 1 - eps;
}
function resolvedClosetFront(fixture: FixtureFootprint, room: Room, respectWalls: boolean) {
  const offset = inches(2);
  const candidates = {
    "x-": { x: fixture.x - fixture.width / 2 - offset, z: fixture.z },
    "x+": { x: fixture.x + fixture.width / 2 + offset, z: fixture.z },
    "z-": { x: fixture.x, z: fixture.z - fixture.depth / 2 - offset },
    "z+": { x: fixture.x, z: fixture.z + fixture.depth / 2 + offset },
  } as const;
  const open = (Object.keys(candidates) as (keyof typeof candidates)[]).filter((side) =>
    containsPoint(room, candidates[side]) && (!respectWalls || !room.walls.some((wall) => crossesWall(fixture, candidates[side], wall))));
  if (fixture.width >= fixture.depth && fixture.front && open.includes(fixture.front)) return fixture.front;
  const longSide = open.filter((side) => fixture.width < fixture.depth ? side.startsWith("x") : side.startsWith("z"));
  if (longSide.length === 1) return longSide[0];
  if (fixture.front && open.includes(fixture.front)) return fixture.front;
  return open[0] ?? fixture.front ?? "z-";
}
export function closetFront(fixture: FixtureFootprint, room: Room) {
  return resolvedClosetFront(fixture, room, false);
}
export function closetRackFront(fixture: FixtureFootprint, room: Room) {
  return resolvedClosetFront(fixture, room, true);
}
export function footprintInside(room: Room, r: Rect) {
  const left = r.x - r.width / 2, right = r.x + r.width / 2, top = r.z - r.depth / 2, bottom = r.z + r.depth / 2;
  if (![[left, top], [right, top], [left, bottom], [right, bottom]].every(([x, z]) => containsPoint(room, { x, z }))) return false;
  // Corners alone miss narrow concave notches. Current room walls are orthogonal.
  return !room.walls.some(({ start: a, end: b }) =>
    (Math.abs(a.x - b.x) < eps && a.x > left + eps && a.x < right - eps && Math.min(a.z, b.z) < bottom - eps && Math.max(a.z, b.z) > top + eps) ||
    (Math.abs(a.z - b.z) < eps && a.z > top + eps && a.z < bottom - eps && Math.min(a.x, b.x) < right - eps && Math.max(a.x, b.x) > left + eps));
}
export function openingRect(room: Room, id: string, depth: number, padding = 0): Rect {
  const o = room.openings.find((o) => o.id === id)!;
  const w = room.walls.find((w) => w.id === o.wallId)!;
  const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
  const dx = (w.end.x - w.start.x) / length, dz = (w.end.z - w.start.z) / length;
  return { x: w.start.x + dx * o.offset - dz * depth / 2, z: w.start.z + dz * o.offset + dx * depth / 2,
    width: Math.abs(dx) * (o.width + padding * 2) + Math.abs(dz) * depth,
    depth: Math.abs(dz) * (o.width + padding * 2) + Math.abs(dx) * depth };
}

export function canPlaceFurniture(room: Room, items: FurniturePlacement[], candidate: FurniturePlacement) {
  const footprint = furnitureFootprint(candidate);
  if (!footprintInside(room, footprint)) return false;
  if (items.some((item) => item.id !== candidate.id && overlaps(footprint, furnitureFootprint(item), inches(1)))) return false;
  if (room.fixtures.some((fixture) => overlaps(footprint, fixture))) return false;
  return !room.openings.some((opening) => opening.kind === "door" && overlaps(footprint, openingRect(room, opening.id, inches(30))));
}

