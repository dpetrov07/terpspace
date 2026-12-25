import { furniture, bedLevels, traditionalBedLevels, shelfGrid } from "@/data/furniture";
import type { FixtureFootprint, FurniturePlacement, Point, Room } from "@/data/room";
import { doorSwing, isStall, stallGeometry } from "@/data/room-geometry";
import { suiteHalls } from "@/data/buildings/suite";
import { counterGeometry, roomCounters } from "@/data/buildings/counters";
import { inches } from "@/data/units";

export type Rect = { x: number; z: number; width: number; depth: number };
const eps = 1e-6;

export function furnitureFootprint(item: FurniturePlacement): Rect {
  const d = furniture[item.furnitureId].dimensions, angle = item.rotation * Math.PI / 180;
  const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  return { x: item.x, z: item.z, width: d.length * c + d.depth * s, depth: d.depth * c + d.length * s };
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
export function footprintInside(room: Pick<Room, "walls">, r: Rect) {
  const left = r.x - r.width / 2, right = r.x + r.width / 2, top = r.z - r.depth / 2, bottom = r.z + r.depth / 2;
  if (![[left, top], [right, top], [left, bottom], [right, bottom]].every(([x, z]) => containsPoint(room, { x: x + Math.sign(r.x - x) * eps, z: z + Math.sign(r.z - z) * eps }))) return false;
  // Corners alone miss narrow concave notches. Current room walls are orthogonal.
  return !room.walls.some(({ start: a, end: b }) =>
    (Math.abs(a.x - b.x) < eps && a.x > left + eps && a.x < right - eps && Math.min(a.z, b.z) < bottom - eps && Math.max(a.z, b.z) > top + eps) ||
    (Math.abs(a.z - b.z) < eps && a.z > top + eps && a.z < bottom - eps && Math.min(a.x, b.x) < right - eps && Math.max(a.x, b.x) > left + eps));
}
export function openingRect(room: Room, id: string, depth: number, padding = 0): Rect {
  const o = room.openings.find((o) => o.id === id)!;
  const w = [...room.walls, ...room.interiorWalls ?? [], ...room.attachedSpaces?.flatMap(space => space.walls) ?? []].find((w) => w.id === o.wallId)!;
  const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
  const dx = (w.end.x - w.start.x) / length, dz = (w.end.z - w.start.z) / length;
  return { x: w.start.x + dx * o.offset - dz * depth / 2, z: w.start.z + dz * o.offset + dx * depth / 2,
    width: Math.abs(dx) * (o.width + padding * 2) + Math.abs(dz) * depth,
    depth: Math.abs(dz) * (o.width + padding * 2) + Math.abs(dx) * depth };
}

export function doorClearance(room: Room, door: Room["openings"][number]) {
  const swing = door.doorLeaf && door.doorLeaf.openAngleDegrees > 0 ? door.doorLeaf.width : 0;
  return openingRect(room, door.id, Math.max(inches(30), swing));
}

type Box = Rect & { rotation: number };

export function turn(p: Point, degrees: number): Point {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: c * p.x + s * p.z, z: c * p.z - s * p.x };
}

export function local(box: Box, p: Point) {
  return turn({ x: p.x - box.x, z: p.z - box.z }, -box.rotation);
}

function boxFor(item: FurniturePlacement) {
  const { length, depth } = furniture[item.furnitureId].dimensions;
  return { ...item, width: length, depth };
}

// Project onto both rectangles' local axes. Touching edges are allowed.
function projected(a: Box, b: Box) {
  const angle = (b.rotation - a.rotation) * Math.PI / 180;
  const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  return { ...local(a, b), width: c * b.width + s * b.depth, depth: c * b.depth + s * b.width };
}
function intersects(a: Box, b: Box) {
  return overlaps({ ...a, x: 0, z: 0 }, projected(a, b)) && overlaps({ ...b, x: 0, z: 0 }, projected(b, a));
}

export function itemHeight(item: FurniturePlacement) {
  return furniture[item.furnitureId].dimensions.height ?? inches(30);
}

export function bedLift(item: FurniturePlacement) {
  const levels = item.furnitureId === "traditional-bed" ? traditionalBedLevels : bedLevels;
  return inches(levels[item.bedHeight ?? "high"] - levels.high);
}

function mattressTop(item: FurniturePlacement) {
  const bed = furniture["traditional-bed"].measurements;
  const top = item.furnitureId === "traditional-bed" ? bed.supportHeight + bed.illustratedMattressThickness : itemHeight(item);
  return top + bedLift(item);
}

export function isBedding(item: FurniturePlacement) {
  return ["bedding", "pillow", "topper", "blanket"].includes(furniture[item.furnitureId].category);
}

function layer(item: FurniturePlacement) {
  const category = furniture[item.furnitureId].category;
  return category === "topper" ? 0 : category === "pillow" ? 4 : category === "blanket" ? 3 : 2;
}

function layerHeight(base: FurniturePlacement, item: FurniturePlacement, items: FurniturePlacement[]) {
  let y = mattressTop(base);
  for (const other of items) {
    if (other.supportId === base.id && other.id !== item.id && layer(other) < layer(item) && intersects(boxFor(item), boxFor(other))) y += itemHeight(other);
  }
  return y;
}

export function settleBedding(items: FurniturePlacement[]) {
  return items.map(item => {
    if (!item.supportId || !isBedding(item)) return item;
    const bed = items.find(base => base.id === item.supportId && furniture[base.furnitureId].model === "bed");
    if (!bed) return item;
    const elevation = layerHeight(bed, item, items);
    return elevation === item.elevation ? item : { ...item, elevation };
  });
}

export function portable(item: FurniturePlacement) {
  return isBedding(item) || ["mini-fridge", "microwave", "lamp", "storage", "appliance", "decor", "monitor-stand", "desk-accessory"].includes(furniture[item.furnitureId].category);
}

export function counterSurfaces(room: Room, item: FurniturePlacement) {
  const category = furniture[item.furnitureId].category;
  if (isBedding(item) || category === "mini-fridge" || (!portable(item) && !["bin", "drawers", "underbed"].includes(category))) return [];
  return roomCounters(room).flatMap(fixture => counterGeometry(fixture, room.buildingId === "prince-frederick").tops);
}

function productSurfaces(item: FurniturePlacement, load: FurniturePlacement) {
  const def = furniture[item.furnitureId];
  if (!("placementInches" in def) || !def.placementInches) return;
  const box = boxFor(item);
  if (isBedding(load) || (furniture[load.furnitureId].category === "mini-fridge" && !def.placementInches.fridgeSupport)) return [];
  const surfaces = furniture[load.furnitureId].category === "mini-fridge" ? def.placementInches.surfaces.slice(0, 1) : def.placementInches.surfaces;
  return surfaces.map(([x, z, width, depth, height]) => {
    const offset = turn({ x: inches(x), z: inches(z) }, item.rotation);
    return { ...box, x: box.x + offset.x, z: box.z + offset.z,
      width: inches(width), depth: inches(depth), elevation: (item.elevation ?? 0) + inches(height) };
  });
}

export function surface(item: FurniturePlacement, load: FurniturePlacement) {
  const def = furniture[item.furnitureId];
  const box = boxFor(item);
  const base = item.elevation ?? 0;
  const category = furniture[load.furnitureId].category;
  const measured = productSurfaces(item, load);
  if (measured) return measured[0];
  if (category === "mini-fridge") return;
  if (isBedding(load)) {
    if (def.model === "bed" && def.mattressId) {
      const mattress = furniture[def.mattressId as FurniturePlacement["furnitureId"]].dimensions;
      return { ...box, width: mattress.length, depth: category === "topper" ? box.depth : mattress.depth, elevation: base + mattressTop(item) };
    }
    return;
  }
  if (def.category === "desk" && "measurements" in def) {
    const { worktopHeight, hutchDepth } = def.measurements;
    const offset = turn({ x: 0, z: hutchDepth / 2 }, item.rotation);
    return { ...box, x: box.x + offset.x, z: box.z + offset.z, depth: box.depth - hutchDepth, elevation: base + worktopHeight };
  }
  if (def.category === "monitor-stand" && !["lamp", "decor", "desk-accessory"].includes(category)) return;
  if (["dresser", "mini-fridge", "shelving", "drawers", "nightstand", "monitor-stand"].includes(def.category)) return { ...box, elevation: base + itemHeight(item) };
}

export function fitSurface(top: Box & { id: string; elevation: number }, item: FurniturePlacement, tolerance = 0) {
  const p = projected(top, boxFor(item));
  const dx = (top.width - p.width) / 2, dz = (top.depth - p.depth) / 2;
  if (dx < -eps || dz < -eps || Math.abs(p.x) > dx + tolerance + eps || Math.abs(p.z) > dz + tolerance + eps) return;
  const clamp = (v: number, limit: number) => Math.abs(v) <= Math.min(tolerance, inches(1.5)) ? 0 : Math.max(-limit, Math.min(limit, v));
  const offset = turn({ x: clamp(p.x, dx), z: clamp(p.z, dz) }, top.rotation);
  return { ...item, x: top.x + offset.x, z: top.z + offset.z, elevation: top.elevation, supportId: top.id };
}

export function cubbies(base: FurniturePlacement, item: FurniturePlacement) {
  const measured = productSurfaces(base, item);
  if (measured) return measured.slice(1);
  const def = furniture[base.furnitureId];
  if (def.category !== "shelving" || def.model.base !== "cube-shelf" || isBedding(item)) return [];
  const box = boxFor(base);
  const { cell, columns, rows, pitch, bottom } = shelfGrid(box.width, itemHeight(base));
  if (itemHeight(item) > cell + eps) return [];
  return Array.from({ length: rows * columns }, (_, i) => {
    const offset = turn({ x: (i % columns - (columns - 1) / 2) * pitch, z: 0 }, base.rotation);
    return { ...box, x: base.x + offset.x, z: base.z + offset.z, width: cell, elevation: bottom + Math.floor(i / columns) * pitch };
  });
}

export function supports(base: FurniturePlacement, item: FurniturePlacement) {
  if (!item.elevation || (item.supportId && item.supportId !== base.id) || !portable(item)) return false;
  const top = surface(base, item);
  if (!top) return false;
  if ((isBedding(item) || Math.abs(top.elevation - item.elevation) < eps) && fitSurface(top, item)) return true;
  return cubbies(base, item).some(cell => Math.abs(cell.elevation - item.elevation!) < eps && !!fitSurface(cell, item));
}

// Local solids follow the model frames in scripts/furniture/umd.py.
function solids(item: FurniturePlacement) {
  const def = furniture[item.furnitureId], box = boxFor(item);
  const h = itemHeight(item), y = item.elevation ?? 0;
  function part(bottom: number, top: number, width = box.width, depth = box.depth, x = 0, z = 0) {
    const offset = turn({ x, z }, item.rotation);
    return { x: item.x + offset.x, z: item.z + offset.z, rotation: item.rotation,
      width, depth, bottom: y + bottom, top: y + top };
  }
  if ("placementInches" in def && def.placementInches) {
    return def.placementInches.solids.map(([x, z, width, depth, bottom, top]) =>
      part(inches(bottom), inches(top), inches(width), inches(depth), inches(x), inches(z)));
  }
  if (item.furnitureId === "traditional-chair" || item.furnitureId === "suite-chair") {
    const seat = furniture[item.furnitureId].measurements.seatHeight;
    return [part(0, seat), part(seat, h, box.width, inches(4), 0, -box.depth / 2 + inches(2))];
  }
  if (def.category === "chair" || (def.category === "seating" && def.model.base === "chair")) {
    const seat = inches(19), back = inches(def.category === "chair" ? 3 : 4.5);
    return [part(0, seat), part(seat, h, box.width, back, 0, (back - box.depth) / 2)];
  }
  if ("measurements" in def && def.category === "desk") {
    const { worktopHeight: top, hutchDepth } = def.measurements;
    if (item.furnitureId === "traditional-desk" || item.furnitureId === "suite-desk") {
      return [
        part(top - inches(1), top),
        part(top, h, box.width, hutchDepth, 0, (hutchDepth - box.depth) / 2),
        part(top - inches(4), top, box.width, inches(1), 0, box.depth / 2 - inches(1)),
        part(inches(11), inches(23), box.width, inches(1), 0, -box.depth / 2 + inches(1)),
        ...[-1, 1].map(side => part(0, top, inches(1), box.depth, side * (box.width / 2 - inches(.5)))),
      ];
    }
    return [
      part(top - inches(.9), top),
      part(top, h, box.width, hutchDepth, 0, (hutchDepth - box.depth) / 2),
      part(top - inches(2.3), top, box.width, inches(1.5), 0, -box.depth / 2 + inches(.75)),
      ...[-1, 1].map(side => part(0, top, inches(1.6), box.depth, side * (box.width / 2 - inches(.8)))),
    ];
  }
  if ("measurements" in def && def.category === "bed") {
    const support = def.measurements.supportHeight + bedLift(item);
    if (item.furnitureId === "traditional-bed" || item.furnitureId === "suite-bed") {
      const end = box.width / 2 - inches(1);
      return [
        part(support - inches(3), support, box.width - inches(4), box.depth),
        part(support, mattressTop(item), furniture["traditional-mattress"].dimensions.length, furniture["traditional-mattress"].dimensions.depth),
        ...[-1, 1].map(side => part(0, h, inches(2), inches(2), end, side * (box.depth / 2 - inches(1)))),
        ...[-1, 1].map(side => part(0, def.measurements.footboardHeight, inches(2), inches(2), -end, side * (box.depth / 2 - inches(1)))),
        part(h - inches(5), h, inches(1), box.depth, end),
        part(def.measurements.footboardHeight - inches(4), def.measurements.footboardHeight, inches(1), box.depth, -end),
      ];
    }
    const span = box.width - inches(4);
    return [
      part(support - inches(.9), h + bedLift(item), span, box.depth - inches(3)),
      ...[-1, 1].flatMap(side => [
        part(support - inches(2.75), support, span, inches(1.5), 0, side * (box.depth / 2 - inches(.75))),
        ...[-1, 1].map(end => part(0, h, inches(2), inches(2),
          end * (box.width / 2 - inches(1)), side * (box.depth / 2 - inches(1)))),
        ...[10, 21, 32].map(at => part(inches(at - 1.325), inches(at + 1.325),
          inches(1.05), box.depth - inches(4), side * (box.width / 2 - inches(1)))),
      ]),
    ];
  }
  return [part(0, h)];
}

function collide(a: FurniturePlacement, b: FurniturePlacement) {
  if ((furniture[a.furnitureId].category === "rug") !== (furniture[b.furnitureId].category === "rug")) return false;
  const ay = a.elevation ?? 0, by = b.elevation ?? 0;
  if (ay >= by + itemHeight(b) - eps || by >= ay + itemHeight(a) - eps || !intersects(boxFor(a), boxFor(b))) return false;
  const aDef = furniture[a.furnitureId], bDef = furniture[b.furnitureId];
  if ((aDef.category === "shelving" && !("placementInches" in aDef && aDef.placementInches) && supports(a, b)) ||
      (bDef.category === "shelving" && !("placementInches" in bDef && bDef.placementInches) && supports(b, a))) return false;
  const other = solids(b);
  return solids(a).some(p => other.some(q => p.bottom < q.top - eps && q.bottom < p.top - eps && intersects(p, q)));
}

export function canPlaceFurniture(room: Room, items: FurniturePlacement[], candidate: FurniturePlacement) {
  const box = boxFor(candidate), y = candidate.elevation ?? 0;
  if (!Number.isFinite(y) || y < 0 || y + itemHeight(candidate) > room.height + eps) return false;
  if (y) {
    const base = items.find(item => supports(item, candidate));
    if (!base && !counterSurfaces(room, candidate).some(top => top.id === candidate.supportId &&
      Math.abs(top.elevation - y) < eps && fitSurface(top, candidate))) return false;
    if (base && isBedding(candidate) && Math.abs(layerHeight(base, candidate, items) - y) > eps) return false;
  }
  const bedroom = containsPoint(room, candidate) ? room
    : room.attachedSpaces?.find(space => space.kind === "bedroom" && containsPoint(space, candidate));
  if (!bedroom) return false;
  if (candidate.rotation % 90 === 0) {
    if (!footprintInside(bedroom, furnitureFootprint(candidate))) return false;
  } else {
    for (const { start, end } of bedroom.walls) {
      const dx = end.x - start.x, dz = end.z - start.z;
      if (intersects(box, { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2,
        width: Math.hypot(dx, dz), depth: 0, rotation: -Math.atan2(dz, dx) * 180 / Math.PI })) return false;
    }
  }
  if (bedroom.fixtures.some(f => {
    if (f.kind !== "counter") return intersects(box, { ...f, rotation: 0 });
    const { rotation, panels } = counterGeometry(f, room.buildingId === "prince-frederick");
    return panels.some(panel => {
      if (panel.top <= y + eps || panel.bottom >= y + itemHeight(candidate) - eps) return false;
      const offset = turn(panel, rotation);
      return intersects(box, { ...panel, x: f.x + offset.x, z: f.z + offset.z, rotation });
    });
  })) return false;
  if (suiteHalls[room.buildingId] && room.interiorWalls?.some(w => {
    if (w.kind !== "interior") return false;
    const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z;
    return intersects(box, { x: (w.start.x + w.end.x) / 2, z: (w.start.z + w.end.z) / 2,
      width: Math.hypot(dx, dz), depth: w.thickness, rotation: -Math.atan2(dz, dx) * 180 / Math.PI });
  })) return false;
  if (room.openings.some(o => o.kind === "door" && !o.closetDoor && intersects(box, { ...doorClearance(room, o), rotation: 0 }))) return false;
  return items.every(item => item.id === candidate.id || !collide(item, candidate));
}

export function clearanceWarning(room: Room, items: FurniturePlacement[], item: FurniturePlacement) {
  const box = boxFor(item);
  if (room.openings.some(o => o.kind === "door" && !o.closetDoor && intersects(box, { ...doorClearance(room, o), rotation: 0 }))) return "Doorway blocked";
  if ((item.elevation ?? 0) + itemHeight(item) > room.height + eps) return "Not enough ceiling clearance";
  for (const other of items) {
    if (other.id === item.id || !collide(item, other)) continue;
    if ([item, other].some(p => ["bed", "desk", "shelving"].includes(furniture[p.furnitureId].category))) return "Insufficient clearance for the frame or shelf";
  }
  if (furniture[item.furnitureId].category === "rug") return;
  for (const fixture of [...room.fixtures, ...room.attachedSpaces?.filter(space => space.kind === "bedroom").flatMap(space => space.fixtures) ?? []]) {
    if (fixture.kind) continue;
    if (intersects(box, { ...fixture, rotation: 0 })) return "Closet blocked";
    const front = fixture.front ?? closetRackFront(fixture, room);
    const axis = front.startsWith("x") ? "x" : "z", size = axis === "x" ? "width" : "depth";
    const reach = inches(12);
    const access = { ...fixture, rotation: 0, [size]: reach,
      [axis]: fixture[axis] + (front.endsWith("+") ? 1 : -1) * (fixture[size] + reach) / 2 };
    if (intersects(box, access)) return "Closet access obstructed";
  }
}

// Carry supported objects in the base's local frame for both dragging and rotation.
export function moveStack(items: FurniturePlacement[], candidate: FurniturePlacement) {
  const original = items.find(item => item.id === candidate.id);
  if (!original) return settleBedding([...items, candidate]);
  const angle = candidate.rotation - original.rotation;
  const lift = (candidate.elevation ?? 0) - (original.elevation ?? 0);
  const stack = new Set([original]);
  for (const base of stack) {
    for (const item of items) if (supports(base, item)) stack.add(item);
  }
  return settleBedding(items.map(item => {
    if (item === original) return candidate;
    if (!stack.has(item)) return item;
    const offset = turn({ x: item.x - original.x, z: item.z - original.z }, angle);
    return { ...item, elevation: item.elevation! + lift, x: candidate.x + offset.x, z: candidate.z + offset.z, rotation: (item.rotation + angle + 360) % 360 };
  }));
}

export function previewPlacement(room: Room, candidate: FurniturePlacement) {
  const items = room.defaultLayout.furniture;
  const next = moveStack(items, candidate);
  return { items: next, valid: next.every((item, i) => item === items[i] || canPlaceFurniture(room, next, item)) };
}

export function entranceDoor(room: Room) {
  return room.openings.find(o => o.id === "door") ?? room.openings.find(o => o.kind === "door");
}

export function walkingClearance(room: Room, furnished: boolean, stallAngles: Record<string, number> = {}) {
  const radius = .19;
  const connected = room.sources.footprint.status === "verified" ? room.attachedSpaces ?? [] : [];
  const spaces = [room, ...connected];
  const obstacles: Box[] = spaces.flatMap(space => space.fixtures.map(f => ({ ...f, rotation: 0 })));
  const moving: { id: string; box: Box; pivot: Point; angle: number; center: Point }[] = [];
  const crossings: Box[] = [];
  if (furnished) obstacles.push(...room.defaultLayout.furniture.filter(item => !item.elevation && furniture[item.furnitureId].category !== "rug").map(boxFor));
  const walls = [...spaces.flatMap(space => space.walls), ...room.interiorWalls ?? []].filter(wall => wall.render !== false);
  for (const wall of walls) {
    const { start, end } = wall;
    const dx = end.x - start.x, dz = end.z - start.z;
    const length = Math.hypot(dx, dz), rotation = -Math.atan2(dz, dx) * 180 / Math.PI;
    const at = (offset: number) => ({ x: start.x + dx / length * offset, z: start.z + dz / length * offset });
    const doors = connected.length ? room.openings.filter(o => o.kind === "door" && !o.closetDoor && o.wallId === wall.id)
      .sort((a, b) => a.offset - b.offset) : [];
    let from = 0;
    for (const door of doors) {
      const edge = door.offset - door.width / 2;
      if (edge > from) obstacles.push({ ...at((from + edge) / 2), width: edge - from, depth: 0, rotation });
      crossings.push({ ...at(door.offset), width: door.width, depth: Math.max(.28, wall.thickness * 2), rotation });
      from = door.offset + door.width / 2;
    }
    if (length > from) obstacles.push({ ...at((from + length) / 2), width: length - from, depth: 0, rotation });
  }
  const entrance = entranceDoor(room);
  for (const door of room.openings.filter(o => o.kind === "door" && !o.closetDoor && !o.swingUnknown && o !== entrance)) {
    const wall = walls.find(w => w.id === door.wallId);
    if (!wall) continue;
    if (isStall(room, door)) {
      const stall = stallGeometry(wall, door);
      const angle = stall.rotation * 180 / Math.PI;
      const offset = turn({ x: stall.hinge, z: stall.pivot }, angle);
      const pivot = { x: wall.start.x + offset.x, z: wall.start.z + offset.z };
      const box = { ...pivot, width: stall.width, depth: stall.depth, rotation: angle };
      obstacles.push(box);
      moving.push({ id: door.id, box, pivot, angle, center: { x: stall.center, z: -stall.pivot } });
      continue;
    }
    const angle = -Math.atan2(wall.end.z - wall.start.z, wall.end.x - wall.start.x) * 180 / Math.PI;
    const { hinge, direction: side, width, angle: swingAngle } = doorSwing(door, connected.length > 0);
    const rotation = angle - side * (swingAngle || 90);
    const pivot = turn({ x: hinge, z: 0 }, angle), offset = turn({ x: side * width / 2, z: 0 }, rotation);
    obstacles.push({ x: wall.start.x + pivot.x + offset.x, z: wall.start.z + pivot.z + offset.z, width, depth: .045, rotation });
  }
  return (point: Point) => {
    for (const { id, box, pivot, angle, center } of moving) {
      box.rotation = angle + (stallAngles[id] ?? 0) * 180 / Math.PI;
      const offset = turn(center, box.rotation);
      box.x = pivot.x + offset.x;
      box.z = pivot.z + offset.z;
    }
    return (spaces.some(space => containsPoint(space, point)) || crossings.some(box => {
      const p = local(box, point);
      return Math.abs(p.x) < box.width / 2 - radius && Math.abs(p.z) < box.depth / 2;
    })) && !obstacles.some(box => {
      const p = local(box, point);
      return Math.hypot(Math.max(0, Math.abs(p.x) - box.width / 2), Math.max(0, Math.abs(p.z) - box.depth / 2)) < radius;
    });
  };
}
