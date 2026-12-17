import type { FurniturePlacement, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { inches } from "@/data/units";
import { fitSurface, doorClearance, furnitureFootprint, portable, previewPlacement, supports, surface, type Rect } from "./furniture-placement";

type Axis = "x" | "z";
export type Guide = { axis: Axis; at: number };
type Snap = Guide & { delta: number };
const tolerance = inches(2);

function* nearbyWalls(room: Room, r: Rect) {
  for (const { start, end } of room.walls) {
    const axis = start.x === end.x ? "x" : "z";
    const along = axis === "x" ? "z" : "x";
    const half = (axis === "x" ? r.depth : r.width) / 2;
    if (start[axis] !== end[axis] || r[along] + half < Math.min(start[along], end[along]) - tolerance ||
      r[along] - half > Math.max(start[along], end[along]) + tolerance) continue;
    const size = axis === "x" ? "width" : "depth";
    if (Math.abs(start[axis] - r[axis]) <= r[size] / 2 + tolerance) yield { axis, at: start[axis], size } as const;
  }
}

function alignment(room: Room, item: FurniturePlacement) {
  const r = furnitureFootprint(item);
  const bounds = roomBounds({ ...room, attachedSpaces: [] });
  const nearest: Partial<Record<Axis, Snap>> = {};
  function offer(axis: Axis, at: number, offset = 0) {
    const delta = at - offset - r[axis];
    if (Math.abs(delta) <= tolerance && Math.abs(delta) < Math.abs(nearest[axis]?.delta ?? Infinity)) {
      nearest[axis] = { axis, at, delta };
    }
  }
  offer("x", bounds.centerX);
  offer("z", bounds.centerZ);
  for (const { axis, at, size } of nearbyWalls(room, r)) {
    offer(axis, at, Math.sign(at - r[axis]) * r[size] / 2);
  }
  function alignRect(other: Rect, edgesOnly = false) {
    for (const axis of ["x", "z"] as const) {
      const size = axis === "x" ? "width" : "depth";
      const along = axis === "x" ? "z" : "x";
      const span = axis === "x" ? "depth" : "width";
      if (Math.abs(r[along] - other[along]) > (r[span] + other[span]) / 2 + inches(12)) continue;
      if (!edgesOnly) offer(axis, other[axis]);
      for (const sign of [-1, 1]) {
        const edge = other[axis] + sign * other[size] / 2;
        offer(axis, edge, -sign * r[size] / 2);
        if (!edgesOnly) offer(axis, edge, sign * r[size] / 2);
      }
    }
  }
  for (const other of room.defaultLayout.furniture) {
    if (item.id !== other.id && !supports(item, other)) alignRect(furnitureFootprint(other));
  }
  for (const fixture of room.fixtures) alignRect(fixture, true);
  for (const door of room.openings) if (door.kind === "door") alignRect(doorClearance(room, door), true);
  return Object.values(nearest);
}

export function dragPlacement(room: Room, item: FurniturePlacement, atHeight: (height: number) => FurniturePlacement | undefined, snap: boolean) {
  const guides: Guide[] = [];
  if (portable(item)) {
    for (const base of room.defaultLayout.furniture) {
      const top = surface(base);
      if (!top) continue;
      const point = atHeight(top.elevation);
      const fit = point && fitSurface(top, point, snap ? inches(3) : 0);
      if (!fit) continue;
      if (snap) for (const axis of ["x", "z"] as const) {
        if (Math.abs(fit[axis] - top[axis]) < 1e-6) guides.push({ axis, at: fit[axis] });
      }
      return { ...previewPlacement(room, fit), guides, item: fit };
    }
  }
  const floor = atHeight(0);
  if (!floor) return;
  if (snap) {
    const matches = alignment(room, floor).sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
    const choices = matches.length === 2 ? [matches, [matches[0]], [matches[1]]] : matches.length ? [matches] : [];
    for (const choice of choices) {
      const adjusted = { ...floor };
      for (const { axis, delta } of choice) adjusted[axis] += delta;
      const preview = previewPlacement(room, adjusted);
      if (preview.valid) return { ...preview, guides: choice, item: adjusted };
    }
  }
  return { ...previewPlacement(room, floor), guides, item: floor };
}

// When a turn would cut into a nearby wall, keep that edge flush.
export function rotatePlacement(room: Room, original: FurniturePlacement, degrees: number, snap: boolean) {
  const item = { ...original, rotation: (degrees % 360 + 360) % 360 };
  const guides: Guide[] = [];
  const before = furnitureFootprint(original), after = furnitureFootprint(item);
  if (snap && !item.elevation) for (const { axis, at, size } of nearbyWalls(room, before)) {
    const dist = before[axis] - at;
    if (Math.abs(dist) >= after[size] / 2 || guides.some(g => g.axis === axis)) continue;
    item[axis] = at + Math.sign(dist) * after[size] / 2;
    guides.push({ axis, at });
  }
  return { ...previewPlacement(room, item), guides, item };
}
