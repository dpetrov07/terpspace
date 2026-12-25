import { furniture } from "@/data/furniture";
import { roomCounters } from "@/data/buildings/counters";
import type { FurniturePlacement, Point, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { inches } from "@/data/units";
import { counterSurfaces, local, cubbies, isBedding, containsPoint, itemHeight, turn, fitSurface, doorClearance, furnitureFootprint, portable, previewPlacement, supports, surface, type Rect } from "./furniture-placement";

type Axis = "x" | "z";
export type Guide = { axis: Axis; at: number };
type Snap = Guide & { delta: number };
const tolerance = inches(3);

function* nearbyWalls(room: Room, r: Rect, reach = tolerance) {
  for (const { start, end } of room.walls) {
    const axis = start.x === end.x ? "x" : "z";
    const along = axis === "x" ? "z" : "x";
    const half = (axis === "x" ? r.depth : r.width) / 2;
    if (start[axis] !== end[axis] || r[along] + half < Math.min(start[along], end[along]) - tolerance ||
      r[along] - half > Math.max(start[along], end[along]) + tolerance) continue;
    const size = axis === "x" ? "width" : "depth";
    if (Math.abs(start[axis] - r[axis]) <= r[size] / 2 + reach) yield { axis, at: start[axis], size } as const;
  }
}

function faceWall(room: Room, item: FurniturePlacement) {
  const def = furniture[item.furnitureId];
  if (item.manualRotation || !["desk", "dresser", "drawers", "nightstand", "shelving", "mini-fridge", "chair", "seating"].includes(def.category)) return item;
  const r = furnitureFootprint(item);
  let closest = tolerance, rotation = item.rotation;
  for (const { axis, at } of nearbyWalls(room, r, def.dimensions.depth / 2 + tolerance)) {
    const distance = item[axis] - at;
    const gap = Math.abs(Math.abs(distance) - def.dimensions.depth / 2);
    if (gap > closest || !containsPoint(room, { ...item, [axis]: at + Math.sign(distance) * inches(.1) })) continue;
    closest = gap;
    rotation = axis === "x" ? distance > 0 ? 90 : 270 : distance > 0 ? 0 : 180;
  }
  return rotation === item.rotation ? item : { ...item, rotation };
}

function alignment(room: Room, item: FurniturePlacement) {
  const r = furnitureFootprint(item);
  const bounds = roomBounds({ ...room, attachedSpaces: [] });
  const nearest: Partial<Record<Axis, Snap>> = {};
  function offer(axis: Axis, at: number, offset = 0, limit = inches(1.5)) {
    const delta = at - offset - r[axis];
    if (Math.abs(delta) <= limit && Math.abs(delta) < Math.abs(nearest[axis]?.delta ?? Infinity)) {
      nearest[axis] = { axis, at, delta };
    }
  }
  offer("x", bounds.centerX);
  offer("z", bounds.centerZ);
  for (const { axis, at, size } of nearbyWalls(room, r)) {
    offer(axis, at, Math.sign(at - r[axis]) * r[size] / 2, tolerance);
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
        offer(axis, edge, -sign * r[size] / 2, inches(2.5));
        if (!edgesOnly) offer(axis, edge, sign * r[size] / 2);
      }
    }
  }
  for (const other of room.defaultLayout.furniture) {
    if (item.id === other.id || other.elevation) continue;
    if ((furniture[item.furnitureId].category === "rug") !== (furniture[other.furnitureId].category === "rug")) continue;
    alignRect(furnitureFootprint(other));
  }
  for (const fixture of room.fixtures) if (fixture.kind !== "counter") alignRect(fixture, true);
  for (const door of room.openings) if (door.kind === "door") alignRect(doorClearance(room, door), true);
  return Object.values(nearest);
}

export function dragPlacement(room: Room, item: FurniturePlacement, atHeight: (height: number) => FurniturePlacement | undefined, snap: boolean) {
  const guides: Guide[] = [];
  if (snap || item.elevation) {
    let best;
    const fixed = counterSurfaces(room, item);
    const movable = portable(item) ? room.defaultLayout.furniture.flatMap(base => {
      const top = surface(base, item);
      return top ? [top, ...cubbies(base, item)] : [];
    }) : [];
    for (const top of [...fixed, ...movable]) {
      const point = atHeight(top.elevation);
      if (!point) continue;
      const bedding = isBedding(item);
      if (fixed.includes(top) && !item.manualRotation) point.rotation = top.rotation;
      if (bedding && !item.manualRotation) point.rotation = (top.rotation + (furniture[item.furnitureId].category === "pillow" ? 90 : 0)) % 360;
      if (snap && bedding && furniture[item.furnitureId].dimensions.length > inches(60)) {
        const cursor = local(top, point);
        if (Math.abs(cursor.x) <= top.width / 2 && Math.abs(cursor.z) <= top.depth / 2) {
          point.x = top.x;
          point.z = top.z;
        }
      }
      const reach = snap ? inches(bedding ? 16 : 7) : 0;
      const fit = fitSurface(top, point, reach)
        ?? (snap && !item.manualRotation && fitSurface(top, { ...point, rotation: top.rotation }, reach));
      if (!fit) continue;
      const distance = Math.hypot(point.x - fit.x, point.z - fit.z);
      const preview = previewPlacement(room, fit);
      if (fixed.includes(top) && !preview.valid) continue;
      if (!best || (preview.valid !== best.valid ? preview.valid : distance < best.distance)) {
        best = { ...preview, distance, item: preview.items.find(p => p.id === item.id)!, top };
      }
    }
    if (best) {
      if (snap) for (const axis of ["x", "z"] as const) {
        if (Math.abs(best.item[axis] - best.top[axis]) < 1e-6) guides.push({ axis, at: best.item[axis] });
      }
      return { ...best, guides };
    }
  }
  const point = atHeight(0);
  if (!point) return;
  const floor: FurniturePlacement = { ...point, supportId: undefined };
  if (snap) {
    // Align appliances with the back of the recess, which can be in front of the room boundary.
    for (const counter of roomCounters(room)) {
      if (Math.abs(floor.x - counter.x) > counter.width / 2 || Math.abs(floor.z - counter.z) > counter.depth / 2 + tolerance) continue;
      const sign = counter.front === "z-" ? -1 : 1;
      const rotation = floor.manualRotation ? floor.rotation : sign === -1 ? 180 : 0;
      const depth = furnitureFootprint({ ...floor, rotation }).depth;
      const at = counter.z - sign * counter.depth / 2;
      const adjusted = { ...floor, rotation, z: at + sign * depth / 2 };
      if (Math.abs(adjusted.z - floor.z) > tolerance) continue;
      const preview = previewPlacement(room, adjusted);
      if (preview.valid) return { ...preview, guides: [{ axis: "z" as const, at }], item: adjusted };
    }
    const oriented = faceWall(room, floor);
    const matches = alignment(room, oriented).sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
    const choices = matches.length === 2 ? [matches, [matches[0]], [matches[1]]] : matches.length ? [matches] : [];
    for (const choice of choices) {
      const adjusted = { ...oriented };
      for (const { axis, delta } of choice) adjusted[axis] += delta;
      const preview = previewPlacement(room, adjusted);
      if (preview.valid) return { ...preview, guides: choice, item: adjusted };
    }
  }
  return { ...previewPlacement(room, floor), guides, item: floor };
}

// When a turn would cut into a nearby wall, keep that edge flush.
export function rotatePlacement(room: Room, original: FurniturePlacement, degrees: number, snap: boolean) {
  const item = { ...original, manualRotation: true, rotation: (degrees % 360 + 360) % 360 };
  const guides: Guide[] = [];
  if (snap && item.elevation) {
    const base = room.defaultLayout.furniture.find(base => supports(base, original));
    const top = base ? (cubbies(base, item).find(cell => Math.abs(cell.elevation - item.elevation!) < 1e-6 && fitSurface(cell, original)) ?? surface(base, item))
      : counterSurfaces(room, item).find(cell => cell.id === item.supportId && Math.abs(cell.elevation - item.elevation!) < 1e-6);
    if (top) Object.assign(item, fitSurface(top, item, inches(3)));
  }
  const before = furnitureFootprint(original), after = furnitureFootprint(item);
  if (snap && !item.elevation) for (const { axis, at, size } of nearbyWalls(room, before)) {
    const dist = before[axis] - at;
    if (Math.abs(dist) >= after[size] / 2 || guides.some(g => g.axis === axis)) continue;
    item[axis] = at + Math.sign(dist) * after[size] / 2;
    guides.push({ axis, at });
  }
  return { ...previewPlacement(room, item), guides, item };
}

export function footprintCorners(item: FurniturePlacement) {
  const { length, depth } = furniture[item.furnitureId].dimensions;
  return [[-1,-1], [1,-1], [1,1], [-1,1]].map(([x,z]) => {
    const offset = turn({ x: x * length / 2, z: z * depth / 2 }, item.rotation);
    return { x: item.x + offset.x, z: item.z + offset.z };
  });
}

type Gap = { start: Point; end: Point; distance: number };

// Measure on actual edges, including when a footprint is rotated.
export function placementGaps(room: Room, items: FurniturePlacement[], item: FurniturePlacement) {
  const outline = footprintCorners(item);
  const nearest = new Map<string, Gap>();
  function measure(points: Point[]) {
    for (const axis of ["x", "z"] as const) {
      const along = axis === "x" ? "z" : "x";
      function extent(shape: Point[], at: number) {
        let min = Infinity, max = -Infinity;
        for (let i = 0; i < shape.length; i++) {
          const a = shape[i], b = shape[(i + 1) % shape.length];
          const span = b[along] - a[along];
          if (Math.abs(span) < 1e-7) continue;
          const t = (at - a[along]) / span;
          if (t < -1e-7 || t > 1 + 1e-7) continue;
          const v = a[axis] + t * (b[axis] - a[axis]);
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
        return { min, max };
      }
      // Between consecutive vertices the clearance varies linearly.
      const values = points.map(p => p[along]);
      const mid = Math.max(Math.min(...values), Math.min(item[along], Math.max(...values)));
      for (const p of [{ ...item, [along]: mid }, ...outline, ...points]) {
        const a = extent(outline, p[along]), b = extent(points, p[along]);
        if (a.min > a.max || b.min > b.max) continue;
        const positive = b.min >= a.max - 1e-7;
        const from = positive ? a.max : a.min, to = positive ? b.min : b.max;
        const distance = positive ? to - from : from - to;
        const key = axis + positive;
        if (distance < -1e-7 || distance > inches(72) || distance >= (nearest.get(key)?.distance ?? Infinity) - 1e-7) continue;
        nearest.set(key, { start: { ...p, [axis]: from }, end: { ...p, [axis]: to }, distance });
      }
    }
  }
  for (const wall of room.walls) measure([wall.start, wall.end]);
  for (const f of room.fixtures) if (f.kind !== "counter") measure([
    { x: f.x - f.width / 2, z: f.z - f.depth / 2 }, { x: f.x + f.width / 2, z: f.z - f.depth / 2 },
    { x: f.x + f.width / 2, z: f.z + f.depth / 2 }, { x: f.x - f.width / 2, z: f.z + f.depth / 2 },
  ]);
  const y = item.elevation ?? 0;
  for (const other of items) {
    const bottom = other.elevation ?? 0;
    if (item.id === other.id || bottom >= y + itemHeight(item) || y >= bottom + itemHeight(other)) continue;
    if (supports(other, item) || supports(item, other)) continue;
    if ((furniture[item.furnitureId].category === "rug") !== (furniture[other.furnitureId].category === "rug")) continue;
    measure(footprintCorners(other));
  }
  return [...nearest.values()].filter(g => g.distance > inches(.125));
}
