import { furniture, type FurnitureId } from "../data/furniture";
import type { FixtureFootprint, FurniturePlacement, Point, Room, SourceInfo } from "../data/room";
import { inches } from "../data/units";

export type FurnitureLayout = {
  id: string;
  name: string;
  source: SourceInfo;
  furniture: FurniturePlacement[];
  notes: string[];
};
type Rect = { x: number; z: number; width: number; depth: number };
type Frame = { u: Point; v: Point; minU: number; minV: number; width: number; depth: number; angle: number };
const bed: FurnitureId = "pyon-chen-adjustable-bed", desk: FurnitureId = "pyon-chen-desk", dresser: FurnitureId = "pyon-chen-dresser";
const eps = 1e-6;

export function furnitureFootprint(item: FurniturePlacement): Rect {
  const d = furniture[item.furnitureId].dimensions, swap = Math.round(item.rotation / 90) % 2 !== 0;
  return { x: item.x, z: item.z, width: swap ? d.depth : d.length, depth: swap ? d.length : d.depth };
}
function overlaps(a: Rect, b: Rect, gap = 0) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap - eps && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap - eps;
}
function containsPoint(room: Room, p: Point) {
  let inside = false;
  for (const { start: a, end: b } of room.walls) {
    if ((a.z > p.z) !== (b.z > p.z) && p.x < a.x + (p.z - a.z) * (b.x - a.x) / (b.z - a.z)) inside = !inside;
  }
  return inside;
}
export function closetFront(fixture: FixtureFootprint, room: Room) {
  const offset = inches(2);
  const candidates = {
    "x-": { x: fixture.x - fixture.width / 2 - offset, z: fixture.z },
    "x+": { x: fixture.x + fixture.width / 2 + offset, z: fixture.z },
    "z-": { x: fixture.x, z: fixture.z - fixture.depth / 2 - offset },
    "z+": { x: fixture.x, z: fixture.z + fixture.depth / 2 + offset },
  } as const;
  const open = (Object.keys(candidates) as (keyof typeof candidates)[]).filter((side) => containsPoint(room, candidates[side]));
  if (fixture.width >= fixture.depth && fixture.front && open.includes(fixture.front)) return fixture.front;
  const longSide = open.filter((side) => fixture.width < fixture.depth ? side.startsWith("x") : side.startsWith("z"));
  if (longSide.length === 1) return longSide[0];
  if (fixture.front && open.includes(fixture.front)) return fixture.front;
  return open[0] ?? fixture.front ?? "z-";
}
export function footprintInside(room: Room, r: Rect) {
  const left = r.x - r.width / 2, right = r.x + r.width / 2, top = r.z - r.depth / 2, bottom = r.z + r.depth / 2;
  if (![[left, top], [right, top], [left, bottom], [right, bottom]].every(([x, z]) => containsPoint(room, { x, z }))) return false;
  // Corners alone miss narrow concave notches. Current room walls are orthogonal.
  return !room.walls.some(({ start: a, end: b }) =>
    (Math.abs(a.x - b.x) < eps && a.x > left + eps && a.x < right - eps && Math.min(a.z, b.z) < bottom - eps && Math.max(a.z, b.z) > top + eps) ||
    (Math.abs(a.z - b.z) < eps && a.z > top + eps && a.z < bottom - eps && Math.min(a.x, b.x) < right - eps && Math.max(a.x, b.x) > left + eps));
}
function frameFor(room: Room): Frame {
  const entry = room.openings.find((o) => o.id === "door")!;
  const w = room.walls.find((w) => w.id === entry.wallId)!;
  const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
  const v = { x: (w.end.z - w.start.z) / length, z: -(w.end.x - w.start.x) / length };
  const u = { x: v.z, z: -v.x };
  const us = room.walls.map((w) => w.start.x * u.x + w.start.z * u.z);
  const vs = room.walls.map((w) => w.start.x * v.x + w.start.z * v.z);
  return { u, v, minU: Math.min(...us), minV: Math.min(...vs), width: Math.max(...us) - Math.min(...us), depth: Math.max(...vs) - Math.min(...vs), angle: -Math.atan2(u.z, u.x) * 180 / Math.PI };
}
function local(f: Frame, p: Point): Point { return { x: p.x * f.u.x + p.z * f.u.z - f.minU, z: p.x * f.v.x + p.z * f.v.z - f.minV }; }
function world(f: Frame, p: Point): Point { return { x: f.u.x * (f.minU + p.x) + f.v.x * (f.minV + p.z), z: f.u.z * (f.minU + p.x) + f.v.z * (f.minV + p.z) }; }
function worldRect(f: Frame, r: Rect): Rect {
  const p = world(f, r), swap = Math.abs(f.u.x) < 0.5;
  return { ...p, width: swap ? r.depth : r.width, depth: swap ? r.width : r.depth };
}
function openingRect(room: Room, id: string, depth: number, padding = 0): Rect {
  const o = room.openings.find((o) => o.id === id)!;
  const w = room.walls.find((w) => w.id === o.wallId)!;
  const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
  const dx = (w.end.x - w.start.x) / length, dz = (w.end.z - w.start.z) / length;
  return { x: w.start.x + dx * o.offset - dz * depth / 2, z: w.start.z + dz * o.offset + dx * depth / 2,
    width: Math.abs(dx) * (o.width + padding * 2) + Math.abs(dz) * depth,
    depth: Math.abs(dz) * (o.width + padding * 2) + Math.abs(dx) * depth };
}

function storage(room: Room, f: Frame) {
  const bodies: Rect[] = room.fixtures.map((fixture) => ({ ...local(f, fixture), width: Math.abs(f.u.x) < 0.5 ? fixture.depth : fixture.width, depth: Math.abs(f.u.x) < 0.5 ? fixture.width : fixture.depth }));
  const fixtureClearance: Rect[] = room.fixtures.map((fixture) => {
    const front = closetFront(fixture, room), extra = inches(24);
    return { x: fixture.x + (front === "x-" ? -extra / 2 : front === "x+" ? extra / 2 : 0),
      z: fixture.z + (front === "z-" ? -extra / 2 : front === "z+" ? extra / 2 : 0),
      width: fixture.width + (front.startsWith("x") ? extra : 0), depth: fixture.depth + (front.startsWith("z") ? extra : 0) };
  });
  const groups: Point[][] = [];
  for (let i = 0; i < room.walls.length; i++) {
    if (room.walls[i].height !== null) continue;
    const points: Point[] = [];
    while (i < room.walls.length && room.walls[i].height === null) { points.push(local(f, room.walls[i].start), local(f, room.walls[i].end)); i++; }
    groups.push(points);
  }
  for (const points of groups) {
    const x0 = Math.min(...points.map((p) => p.x)), x1 = Math.max(...points.map((p) => p.x));
    const z0 = Math.min(...points.map((p) => p.z)), z1 = Math.max(...points.map((p) => p.z));
    if (x1 - x0 < inches(40) && z1 - z0 < inches(8) && z0 > f.depth - inches(50) && (x0 < inches(2) || x1 > f.width - inches(2))) {
      bodies.push({ x: (x0 + x1) / 2, z: (z0 + f.depth) / 2, width: x1 - x0, depth: f.depth - z0 });
    }
  }
  // This L-shaped room's wardrobe opens into the side hall, away from the entry wall.
  const pocket = ["path-9595", "path-9603"].map((id) => room.walls.find((w) => w.id === id));
  const sideAccess: Rect[] = [], sideBodies: Rect[] = [];
  if (pocket.every(Boolean)) {
    const p = pocket.flatMap((w) => [local(f, w!.start), local(f, w!.end)]);
    const x0 = Math.min(...p.map((p) => p.x)), x1 = Math.max(...p.map((p) => p.x));
    const z0 = Math.min(...p.map((p) => p.z)), z1 = Math.max(...p.map((p) => p.z));
    sideBodies.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, width: x1 - x0, depth: z1 - z0 });
    sideAccess.push({ x: (x0 + x1 - inches(24)) / 2, z: (z0 + z1) / 2, width: x1 - x0 + inches(24), depth: z1 - z0 });
  }
  const inferredClearance = bodies.slice(room.fixtures.length).map((r) => ({ ...r, z: r.z - inches(12), depth: r.depth + inches(24) }));
  return { reserved: [...fixtureClearance, ...[...inferredClearance, ...sideAccess].map((r) => worldRect(f, r))], bodies: [...bodies, ...sideBodies].map((r) => worldRect(f, r)) };
}

export function validateFurnitureLayout(room: Room, items: FurniturePlacement[]): string[] {
  const errors: string[] = [], f = frameFor(room), footprints = items.map(furnitureFootprint);
  const storageZones = storage(room, f), reserved = [...storageZones.reserved];
  for (const o of room.openings.filter((o) => o.kind === "door")) {
    reserved.push(openingRect(room, o.id, o.doorLeaf?.openAngleDegrees && o.doorLeaf.openAngleDegrees < 0 ? inches(30) : Math.max(o.width, o.doorLeaf?.width ?? 0), inches(3)));
  }
  footprints.forEach((r, i) => {
    if (!footprintInside(room, { ...r, width: r.width + inches(1), depth: r.depth + inches(1) })) errors.push(`${items[i].id}: outside floor or too close to a notch`);
    if (reserved.some((zone) => overlaps(r, zone))) errors.push(`${items[i].id}: door or storage clearance`);
    if (footprints.slice(0, i).some((other) => overlaps(r, other, inches(2)))) errors.push(`${items[i].id}: furniture overlap`);
    for (const o of room.openings.filter((o) => o.kind === "window")) {
      if (overlaps(r, openingRect(room, o.id, inches(18), inches(1)))) errors.push(`${items[i].id}: window clearance`);
    }
  });
  // Preserve a 30-inch main aisle. For the L shape, keep the narrow entry hall open.
  const entry = room.openings.find((o) => o.id === "door")!;
  const w = room.walls.find((w) => w.id === entry.wallId)!;
  const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
  const entrance = local(f, { x: w.start.x + (w.end.x - w.start.x) * entry.offset / length, z: w.start.z + (w.end.z - w.start.z) * entry.offset / length });
  const aisle = worldRect(f, { x: entrance.x, z: (inches(80) + f.depth) / 2, width: inches(30), depth: Math.max(0, f.depth - inches(80)) });
  if (!footprintInside(room, { ...aisle, depth: aisle.depth - inches(2) })) errors.push("Main aisle leaves the usable floor");
  if (footprints.some((r) => overlaps(r, aisle))) errors.push("Main 30-inch aisle is obstructed");
  // Check usable desk fronts and drawer fronts, rather than just their solid footprints.
  items.forEach((item, i) => {
    const def = furniture[item.furnitureId];
    if (def.category !== "desk" && def.category !== "dresser") return;
    const angle = item.rotation * Math.PI / 180, clearance = inches(def.category === "desk" ? 30 : 24);
    const d = def.dimensions, normal = { x: Math.sin(angle), z: Math.cos(angle) };
    const front: Rect = { x: item.x + normal.x * (d.depth / 2 + clearance / 2), z: item.z + normal.z * (d.depth / 2 + clearance / 2),
      width: Math.abs(normal.x) * clearance + Math.abs(normal.z) * Math.min(d.length, inches(24)),
      depth: Math.abs(normal.z) * clearance + Math.abs(normal.x) * Math.min(d.length, inches(24)) };
    if (!footprintInside(room, front) || footprints.some((r, j) => j !== i && overlaps(r, front)) || storageZones.bodies.some((r) => overlaps(r, front))) errors.push(`${item.id}: front access is obstructed`);
  });
  return errors;
}

export function canPlaceFurniture(room: Room, items: FurniturePlacement[], candidate: FurniturePlacement) {
  const footprint = furnitureFootprint(candidate);
  if (!footprintInside(room, footprint)) return false;
  if (items.some((item) => item.id !== candidate.id && overlaps(footprint, furnitureFootprint(item), inches(1)))) return false;
  if (room.fixtures.some((fixture) => overlaps(footprint, fixture))) return false;
  return !room.openings.some((opening) => opening.kind === "door" && overlaps(footprint, openingRect(room, opening.id, inches(30))));
}

type LocalItem = { id: string; furnitureId: FurnitureId; x: number; z: number; rotation: number };
function template(f: Frame, type: "single-dorm" | "single-side" | "single-corner-entry" | "single-corner" | "two-dorm" | "two-window", offset: number): LocalItem[] {
  const W = f.width / inches(1), z = offset;
  const item = (id: string, furnitureId: FurnitureId, x: number, z: number, rotation: number): LocalItem => ({ id, furnitureId, x: inches(x), z: inches(z), rotation });
  if (type === "single-dorm") return [item("bed-1", bed, 21.5, 60.5 + z, 90), item("desk-1", desk, W - 15, 84 + z, 270), item("dresser-1", dresser, W - 14, 137 + z, 270)];
  if (type === "single-side") return [item("bed-1", bed, 21.5, 60.5 + z, 90), item("desk-1", desk, W - 15, 39 + z, 270), item("dresser-1", dresser, W - 14, 78 + z, 270)];
  if (type === "single-corner-entry") return [item("bed-1", bed, W - 22.5, 60.5 + z, 90), item("dresser-1", dresser, 15, f.depth / inches(1) - 42, 90), item("desk-1", desk, 16, 57 + z, 90)];
  if (type === "single-corner") return [item("bed-1", bed, W - 22.5, 60.5 + z, 90), item("dresser-1", dresser, 15, 18 + z, 90), item("desk-1", desk, 16, 57 + z, 90)];
  if (type === "two-dorm") return [item("bed-1", bed, 21.5, 44 + z, 90), item("bed-2", bed, W - 21.5, 44 + z, 90),
    item("desk-1", desk, 15, 112 + z, 90), item("desk-2", desk, W - 15, 112 + z, 270),
    item("dresser-1", dresser, 14, 154 + z, 90), item("dresser-2", dresser, W - 14, 154 + z, 270)];
  return [item("desk-1", desk, 23, 16 + z, 0), item("desk-2", desk, W - 23, 16 + z, 0),
    item("bed-1", bed, 21.5, 101.5 + z, 90), item("bed-2", bed, W - 21.5, 101.5 + z, 90),
    item("dresser-1", dresser, 17, 159 + z, 0), item("dresser-2", dresser, W - 17, 159 + z, 0)];
}
function place(f: Frame, items: LocalItem[], mirrored: boolean): FurniturePlacement[] {
  return items.map((item) => {
    const p = world(f, { x: mirrored ? f.width - item.x : item.x, z: item.z });
    const rotation = mirrored ? furniture[item.furnitureId].category === "bed" ? 180 - item.rotation : -item.rotation : item.rotation;
    return { id: item.id, furnitureId: item.furnitureId, ...p, rotation: ((rotation + f.angle) % 360 + 360) % 360 };
  });
}

export function createIllustrativeLayouts(room: Room): FurnitureLayout[] {
  const f = frameFor(room), layouts: FurnitureLayout[] = [];
  const wardrobes = room.fixtures.filter((fixture) => !fixture.kind).length;
  const source: SourceInfo = { status: "placeholder", description: "Illustrative furniture quantities and arrangements use published UMD sizes. Starting set count follows apparent wardrobes where a checked layout fits; occupancy and supplied furniture are unverified." };
  for (const configuration of ["one-set", "one-set-mirrored", "two-sets"] as const) {
    let found = false;
    for (const type of configuration === "two-sets" ? ["two-dorm", "two-window"] as const : ["single-dorm", "single-side", "single-corner-entry", "single-corner"] as const) {
      for (const mirrored of [configuration === "one-set-mirrored"]) {
        for (const offset of [0, 3, 6, 9, 12, 15, 18, 21, 24]) {
          const items = place(f, template(f, type, offset), mirrored);
          if (validateFurnitureLayout(room, items).length) continue;
          layouts.push({ id: configuration, name: configuration === "two-sets" ? "Two furniture sets · illustrative" : configuration === "one-set-mirrored" ? "One set · mirrored · illustrative" : "One furniture set · illustrative", source, furniture: items,
            notes: [`${type}${mirrored ? " (mirrored)" : ""}; room-relative template, not an occupancy assignment.`, "Planning allowances: 30-inch main aisle/desk access and 24-inch drawer/inferred-storage access. Actual usable clearances need confirmation against real room measurements."] });
          found = true; break;
        }
        if (found) break;
      }
      if (found) break;
    }
  }
  if (!layouts.length) layouts.push({ id: "unfurnished", name: "No checked template fits", source, furniture: [], notes: ["No complete furniture set met the conservative template checks; manual placement is needed."] });
  if (wardrobes >= 2 && !layouts.some((l) => l.id === "two-sets")) layouts[0].notes.push("Two apparent wardrobes suggest two furniture sets, but no checked two-set arrangement fits this traced floor. Room occupancy needs confirmation.");
  layouts.sort((a, b) => Number(b.id === (wardrobes >= 2 ? "two-sets" : "one-set")) - Number(a.id === (wardrobes >= 2 ? "two-sets" : "one-set")));
  return layouts;
}
