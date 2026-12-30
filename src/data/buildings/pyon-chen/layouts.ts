import { furniture, furniturePresets, type FurnitureId } from "@/data/furniture";
import type { FurniturePlacement, Point, Room, SourceInfo } from "@/data/room";
import { inches } from "@/data/units";
import { canPlaceFurniture, closetFront, footprintInside, furnitureFootprint, openingRect, overlaps, turn, type Rect } from "@/lib/furniture-placement";

export type FurnitureLayout = {
  id: string;
  name: string;
  source: SourceInfo;
  furniture: FurniturePlacement[];
  notes: string[];
};
type Frame = { u: Point; v: Point; minU: number; minV: number; width: number; depth: number; angle: number };
const bed: FurnitureId = "pyon-chen-adjustable-bed", desk: FurnitureId = "pyon-chen-desk", dresser: FurnitureId = "pyon-chen-dresser";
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
function storage(room: Room, f: Frame) {
  const closetBuffer = inches(12);
  const bodies: Rect[] = room.fixtures.map((fixture) => ({ ...local(f, fixture), width: Math.abs(f.u.x) < 0.5 ? fixture.depth : fixture.width, depth: Math.abs(f.u.x) < 0.5 ? fixture.width : fixture.depth }));
  const fixtureClearance: Rect[] = room.fixtures.map((fixture) => {
    const front = fixture.front ?? closetFront(fixture, room), extra = fixture.kind ? 0 : closetBuffer;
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
  const pocket = room.sidePocketWalls;
  const sideAccess: Rect[] = [], sideBodies: Rect[] = [];
  if (pocket?.length === 2) {
    const p = pocket.flatMap((w) => [local(f, w.start), local(f, w.end)]);
    const x0 = Math.min(...p.map((p) => p.x)), x1 = Math.max(...p.map((p) => p.x));
    const z0 = Math.min(...p.map((p) => p.z)), z1 = Math.max(...p.map((p) => p.z));
    sideBodies.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, width: x1 - x0, depth: z1 - z0 });
    sideAccess.push({ x: (x0 + x1 - inches(24)) / 2, z: (z0 + z1) / 2, width: x1 - x0 + inches(24), depth: z1 - z0 });
  }
  const inferredClearance = bodies.slice(room.fixtures.length).map((r) => ({ ...r, z: r.z - closetBuffer / 2, depth: r.depth + closetBuffer }));
  return { reserved: [...fixtureClearance, ...[...inferredClearance, ...sideAccess].map((r) => worldRect(f, r))], bodies: [...bodies, ...sideBodies].map((r) => worldRect(f, r)) };
}

export function validateFurnitureLayout(room: Room, items: FurniturePlacement[]): string[] {
  const errors: string[] = [], f = frameFor(room), footprints = items.map(furnitureFootprint);
  const storageZones = storage(room, f), reserved = [...storageZones.reserved];
  for (const o of room.openings.filter((o) => o.kind === "door" && !o.closetDoor)) {
    reserved.push(openingRect(room, o.id, o.doorLeaf?.openAngleDegrees && o.doorLeaf.openAngleDegrees < 0 ? inches(30) : Math.max(o.width, o.doorLeaf?.width ?? 0), inches(3)));
  }
  footprints.forEach((r, i) => {
    if (!footprintInside(room, { ...r, width: r.width + inches(1), depth: r.depth + inches(1) })) errors.push(`${items[i].id}: outside floor or too close to a notch`);
    if (reserved.some((zone) => overlaps(r, zone))) errors.push(`${items[i].id}: door or storage clearance`);
    if (footprints.slice(0, i).some((other, j) => overlaps(r, other)
      && !(furniture[items[i].furnitureId].category === "chair" && items[i].id === `chair-${items[j].id}`
        && canPlaceFurniture(room, [items[j]], items[i])))) errors.push(`${items[i].id}: furniture overlap`);
    for (const o of room.openings.filter((o) => o.kind === "window")) {
      const lowBed = furniture[items[i].furnitureId].category === "bed" && items[i].bedHeight === "low";
      if (!lowBed && overlaps(r, openingRect(room, o.id, inches(18), inches(1)))) errors.push(`${items[i].id}: window clearance`);
    }
  });
  // Preserve a 30-inch main aisle. For the L shape, keep the narrow entry hall open.
  const entry = room.openings.find((o) => o.id === "door")!;
  const w = room.walls.find((w) => w.id === entry.wallId)!;
  const length = Math.hypot(w.end.x - w.start.x, w.end.z - w.start.z);
  const entrance = local(f, { x: w.start.x + (w.end.x - w.start.x) * entry.offset / length, z: w.start.z + (w.end.z - w.start.z) * entry.offset / length });
  if (entry.planSource.status !== "verified") {
    const aisleLocal = { x: entrance.x, z: (inches(80) + f.depth) / 2, width: inches(30), depth: Math.max(0, f.depth - inches(80)) };
    const aisle = worldRect(f, aisleLocal);
    if (!footprintInside(room, worldRect(f, { ...aisleLocal, depth: Math.max(0, aisleLocal.depth - inches(2)) }))) errors.push("Main aisle leaves the usable floor");
    if (footprints.some((r) => overlaps(r, aisle))) errors.push("Main 30-inch aisle is obstructed");
  }
  // Check usable desk fronts and drawer fronts, rather than just their solid footprints.
  items.forEach((item, i) => {
    const def = furniture[item.furnitureId];
    if (def.category !== "desk" && def.category !== "dresser") return;
    const angle = item.rotation * Math.PI / 180, clearance = inches(def.category === "desk" ? 30 : 24);
    const d = def.dimensions, normal = { x: Math.sin(angle), z: Math.cos(angle) };
    const front: Rect = { x: item.x + normal.x * (d.depth / 2 + clearance / 2), z: item.z + normal.z * (d.depth / 2 + clearance / 2),
      width: Math.abs(normal.x) * clearance + Math.abs(normal.z) * Math.min(d.length, inches(24)),
      depth: Math.abs(normal.z) * clearance + Math.abs(normal.x) * Math.min(d.length, inches(24)) };
    if (!footprintInside(room, front) || footprints.some((r, j) => j !== i && items[j].id !== `chair-${item.id}` && overlaps(r, front)) || storageZones.bodies.some((r) => overlaps(r, front))) errors.push(`${item.id}: front access is obstructed`);
  });
  return errors;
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

function compactSingle(room: Room, f: Frame, initial: FurniturePlacement[]): FurniturePlacement[] {
  const items = [...initial];
  const order = [bed, desk, dresser].map((id) => items.findIndex((item) => item.furnitureId === id));
  for (const index of order) {
    const current = items[index], position = local(f, current);
    const footprint = furnitureFootprint(current), swap = Math.abs(f.u.x) < 0.5;
    const width = swap ? footprint.depth : footprint.width;
    const depth = swap ? footprint.width : footprint.depth;
    const left = position.x < f.width / 2;
    const edge = left ? width / 2 + inches(1) : f.width - width / 2 - inches(1);
    const step = inches(3);
    let placed = false;
    const tryPosition = (x: number, z: number) => {
      const candidate = { ...current, ...world(f, { x, z }) };
      const next = [...items]; next[index] = candidate;
      if (validateFurnitureLayout(room, current.furnitureId === desk ? next.filter((item) => item.furnitureId !== dresser) : next).length) return false;
      items[index] = candidate;
      return true;
    };
    if (current.furnitureId === dresser) {
      for (let x = edge; left ? x <= f.width / 2 : x >= f.width / 2; x += left ? step : -step) {
        for (let z = depth / 2 + inches(1); z <= f.depth - depth / 2; z += step) {
          if (tryPosition(x, z)) { placed = true; break; }
        }
        if (placed) break;
      }
    } else {
      for (let z = depth / 2 + inches(1); z <= position.z + step && !placed; z += step) {
        for (let x = edge; left ? x <= f.width / 2 : x >= f.width / 2; x += left ? step : -step) {
          if (tryPosition(x, z)) { placed = true; break; }
        }
      }
    }
  }
  return validateFurnitureLayout(room, items).length ? initial : items;
}

function alongWalls(room: Room, f: Frame, sets: 1 | 2, traditional?: "traditional" | "suite"): FurniturePlacement[] | null {
  const entry = room.openings.find((opening) => opening.id === "door")!;
  const entryWall = room.walls.find((wall) => wall.id === entry.wallId)!;
  const backAtZero = local(f, entryWall.start).z > f.depth / 2;
  if (traditional && sets === 2) {
    const windowWall = room.walls.find(w => w.id === room.openings.find(o => o.kind === "window")?.wallId);
    if (windowWall) {
      const a = local(f, windowWall.start), b = local(f, windowWall.end);
      if (Math.abs(a.z - b.z) < .001) {
        f = { ...f, minU: f.minU + Math.min(a.x, b.x), width: Math.abs(a.x - b.x) };
      }
    }
  }
  const groups: { side: number; kinds: ("bed" | "desk" | "dresser")[] }[] = sets === 2
    ? [{ side: 0, kinds: ["bed", "desk", "dresser"] }, { side: 1, kinds: ["bed", "desk", "dresser"] }]
    : [{ side: 1, kinds: ["bed"] }, { side: 0, kinds: ["desk", "dresser"] }];
  const spacing = traditional === "suite" ? [[inches(1), inches(.5), 0]]
    : [[inches(3), inches(1), inches(2)], [inches(2), inches(0.5), 0]];
  for (const [step, margin, gap] of spacing) {
    for (let bedOffset = 0; bedOffset <= inches(24); bedOffset += inches(traditional ? 1 : 6)) {
      const items: FurniturePlacement[] = [];
      for (const { side, kinds } of groups) {
        let after = kinds[0] === "bed" ? bedOffset : 0;
        for (const kind of kinds) {
          const furnitureId = traditional ? `${traditional}-${kind}` as const : { bed, desk, dresser }[kind];
          const dimensions = furniture[furnitureId].dimensions;
          const width = dimensions.depth, depth = dimensions.length;
          const rotation = (f.angle + (kind === "bed" ? backAtZero ? 90 : 270 : side === 0 ? 90 : 270) + 360) % 360;
          let placed = false;
          const minInset = width / 2 + margin, minDistance = after + depth / 2 + margin;
          const maxDistance = f.depth - depth / 2 - margin;
          for (let first = kind === "bed" ? minDistance : minInset; first <= (kind === "bed" ? maxDistance : traditional ? minInset : f.width / 2) && !placed; first += step) {
            for (let second = kind === "bed" ? minInset : minDistance; second <= (kind === "bed" ? traditional ? minInset : f.width / 2 : maxDistance); second += step) {
              const inset = kind === "bed" ? second : first, distance = kind === "bed" ? first : second;
              const x = side === 0 ? inset : f.width - inset;
              const z = backAtZero ? distance : f.depth - distance;
              const candidate: FurniturePlacement = { id: `${kind}-${sets === 2 ? side + 1 : 1}`, furnitureId, ...world(f, { x, z }), rotation };
              if (traditional && kind === "bed" && sets === 2) candidate.bedHeight = "low";
              if (validateFurnitureLayout(room, [...items, candidate]).length) continue;
              items.push(candidate);
              after = distance + depth / 2 + gap;
              placed = true;
              break;
            }
          }
          if (!placed) break;
        }
      }
      if (items.length === sets * 3) return items;
    }
  }
  return null;
}

function completeFallback(room: Room, sets: number, includeDressers = true): FurniturePlacement[] | null {
  const xs = room.walls.map((wall) => wall.start.x), zs = room.walls.map((wall) => wall.start.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const traditional = furniturePresets[room.buildingId]?.buildingId;
  const ids = traditional ? { bed: `${traditional}-bed`, desk: `${traditional}-desk`, dresser: `${traditional}-dresser` } as const : { bed, desk, dresser };
  type Kind = keyof typeof ids;
  const candidates = {} as Record<Kind, FurniturePlacement[]>;
  for (const kind of Object.keys(ids) as Kind[]) {
    const choices: FurniturePlacement[] = [];
    if (traditional) {
      const d = furniture[ids[kind]].dimensions;
      for (const wall of room.walls) {
        const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
        const length = Math.hypot(dx, dz);
        const rotation = (360 - Math.atan2(dz, dx) * 180 / Math.PI) % 360;
        for (let pos = d.length / 2 + inches(.5); pos <= length - d.length / 2; pos += inches(4)) {
          const offset = turn({ x: pos, z: d.depth / 2 + inches(.5) }, rotation);
          const item = { id: `${kind}-1`, furnitureId: ids[kind], x: wall.start.x + offset.x, z: wall.start.z + offset.z, rotation };
          if (!validateFurnitureLayout(room, [item]).length) choices.push(item);
        }
      }
      candidates[kind] = choices;
      continue;
    }
    for (let x = minX + 0.2; x < maxX - 0.2; x += inches(6)) for (let z = minZ + 0.2; z < maxZ - 0.2; z += inches(6)) for (const rotation of [0, 90, 180, 270]) {
      const item = { id: `${kind}-1`, furnitureId: ids[kind], x, z, rotation };
      if (!validateFurnitureLayout(room, [item]).length) choices.push(item);
    }
    choices.sort((a, b) => Math.min(a.x - minX, maxX - a.x, a.z - minZ, maxZ - a.z) - Math.min(b.x - minX, maxX - b.x, b.z - minZ, maxZ - b.z));
    candidates[kind] = choices;
  }
  const bedFirst: Kind[] = sets === 2 ? ["bed", "bed", "desk", "desk", "dresser", "dresser"] : ["bed", "desk", "dresser"];
  const attempts: { order: Kind[]; limit: number; budget: number }[] = !includeDressers
    ? [{ order: ["bed", "bed", "desk", "desk"], limit: 180, budget: 25000 }]
    : sets === 2
    ? [{ order: bedFirst, limit: 80, budget: 1000 }, { order: bedFirst, limit: 200, budget: 100000 },
       { order: ["desk", "desk", "bed", "bed", "dresser", "dresser"], limit: 160, budget: 220000 }]
    : [{ order: bedFirst, limit: 80, budget: 1000 }, { order: bedFirst, limit: 200, budget: 100000 }];
  for (const { order, limit, budget } of attempts) {
    let checks = 0;
    const search = (items: FurniturePlacement[], indices: Partial<Record<Kind, number>>): FurniturePlacement[] | null => {
      if (items.length === order.length) return items;
      if (checks > budget) return null;
      const kind = order[items.length];
      for (let index = (indices[kind] ?? -1) + 1; index < Math.min(candidates[kind].length, limit); index++) {
        const number = items.filter((item) => item.furnitureId === ids[kind]).length + 1;
        const next = [...items, { ...candidates[kind][index], id: `${kind}-${number}` }];
        checks++;
        if (!validateFurnitureLayout(room, next).length) {
          const result = search(next, { ...indices, [kind]: index });
          if (result) return result;
        }
      }
      return null;
    };
    const result = search([], {});
    if (result) return result;
  }
  return null;
}

export function createIllustrativeLayouts(room: Room, illustrativeSets?: 1 | 2): FurnitureLayout[] {
  const f = frameFor(room), layouts: FurnitureLayout[] = [];
  const traditional = furniturePresets[room.buildingId]?.buildingId;
  const wardrobes = room.fixtures.filter((fixture) => !fixture.kind).length;
  const sets = room.intendedOccupancy ?? illustrativeSets ?? (wardrobes >= 2 ? 2 : 1);
  const source: SourceInfo = { status: "placeholder", description: room.intendedOccupancy
    ? "Illustrative furniture arrangement uses the selected room occupancy and published UMD sizes; supplied furniture is unverified."
    : illustrativeSets ? "Illustrative furniture quantities use a building planning assumption and published UMD sizes; occupancy and supplied furniture are unverified."
    : "Illustrative furniture quantities and arrangements use published UMD sizes. Starting set count follows apparent wardrobes where a checked layout fits; occupancy and supplied furniture are unverified." };
  for (const configuration of ["one-set", "one-set-mirrored", "two-sets"] as const) {
    if (traditional && configuration !== (sets === 2 ? "two-sets" : "one-set")) continue;
    if ((configuration === "two-sets" && sets === 2) || (configuration === "one-set" && sets === 1 && (room.attachedSpaces?.length || traditional))) {
      const items = alongWalls(room, f, sets, traditional);
      if (items) {
        layouts.push({ id: configuration, name: sets === 2 ? "Two furniture sets · illustrative" : "One furniture set · illustrative", source, furniture: items,
          notes: ["Furniture arranged along opposite side walls; checked against floor, opening, storage and furniture clearances."] });
        continue;
      }
    }
    if (traditional) continue;
    let found = false;
    for (const type of configuration === "two-sets" ? ["two-dorm", "two-window"] as const : ["single-dorm", "single-side", "single-corner-entry", "single-corner"] as const) {
      for (const mirrored of [configuration === "one-set-mirrored"]) {
        for (const offset of [0, 3, 6, 9, 12, 15, 18, 21, 24]) {
          const items = place(f, template(f, type, offset), mirrored);
          if (validateFurnitureLayout(room, items).length) continue;
          layouts.push({ id: configuration, name: configuration === "two-sets" ? "Two furniture sets · illustrative" : configuration === "one-set-mirrored" ? "One set · mirrored · illustrative" : "One furniture set · illustrative", source, furniture: sets === 1 ? compactSingle(room, f, items) : items,
            notes: [`${type}${mirrored ? " (mirrored)" : ""}; room-relative template, not an occupancy assignment.`, "Planning allowances: 30-inch main aisle/desk access, 24-inch drawer access, and a 12-inch closet buffer. Actual usable clearances need confirmation against real room measurements."] });
          found = true; break;
        }
        if (found) break;
      }
      if (found) break;
    }
  }
  const wanted = sets === 2 ? "two-sets" : "one-set";
  if (!layouts.some((layout) => layout.id === wanted)) {
    const items = completeFallback(room, sets);
    if (items) layouts.push({ id: wanted, name: sets === 2 ? "Two furniture sets · illustrative" : "One furniture set · illustrative", source, furniture: sets === 2 || traditional ? items : compactSingle(room, f, items),
      notes: ["Automatically arranged using the same floor, opening, storage and furniture clearance checks as the room templates."] });
  }
  if (room.openings.find(opening => opening.id === "door")?.swingUnknown && sets === 2 && !layouts.some(layout => layout.id === wanted)) {
    const items = completeFallback(room, sets, false);
    if (items) layouts.push({ id: wanted, name: "Two beds and desks · illustrative", source, furniture: items,
      notes: ["A pair of dressers did not fit with the existing door, window and storage clearances."] });
  }
  if (!layouts.length) {
    const xs = room.walls.flatMap((wall) => [wall.start.x, wall.end.x]);
    const zs = room.walls.flatMap((wall) => [wall.start.z, wall.end.z]);
    let checkedBed: FurniturePlacement | undefined;
    for (let x = Math.min(...xs) + 0.2; x < Math.max(...xs) - 0.2 && !checkedBed; x += 0.15) {
      for (let z = Math.min(...zs) + 0.2; z < Math.max(...zs) - 0.2 && !checkedBed; z += 0.15) {
        for (const rotation of [0, 90, 180, 270]) {
          const candidate = { id: "bed-1", furnitureId: traditional ? `${traditional}-bed` as const : bed, x, z, rotation };
          if (!validateFurnitureLayout(room, [candidate]).length) { checkedBed = candidate; break; }
        }
      }
    }
    if (checkedBed) layouts.push({ id: "bed-only", name: "Bed only · illustrative", source, furniture: [checkedBed], notes: ["A complete furniture set did not fit a checked template; place other items manually."] });
    else layouts.push({ id: "unfurnished", name: "No checked template fits", source, furniture: [], notes: ["No complete furniture set met the conservative template checks; manual placement is needed."] });
  }
  if (wardrobes >= 2 && !layouts.some((l) => l.id === "two-sets")) layouts[0].notes.push("Two apparent wardrobes suggest two furniture sets, but no checked two-set arrangement fits this traced floor. Room occupancy needs confirmation.");
  const entry = room.openings.find((opening) => opening.id === "door")!;
  const wall = room.walls.find((candidate) => candidate.id === entry.wallId)!;
  const length = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z);
  const doorway = { x: wall.start.x + (wall.end.x - wall.start.x) * entry.offset / length,
    z: wall.start.z + (wall.end.z - wall.start.z) * entry.offset / length };
  for (const layout of layouts) layout.furniture = layout.furniture.map((item) => {
    if (item.furnitureId !== bed || entry.planSource.status === "verified") return item;
    const angle = item.rotation * Math.PI / 180;
    return Math.cos(angle) * (item.x - doorway.x) - Math.sin(angle) * (item.z - doorway.z) < 0
      ? { ...item, rotation: (item.rotation + 180) % 360 } : item;
  });
  const chair = traditional ? `${traditional}-chair` as const : "pyon-chen-chair";
  const deskId = traditional ? `${traditional}-desk` as const : desk;
  const distance = (furniture[deskId].dimensions.depth + furniture[chair].dimensions.depth) / 2;
  for (const layout of layouts) {
    for (const item of layout.furniture.filter(item => item.furnitureId === deskId)) {
      // Center first, then shift along the worktop to clear window and aisle buffers.
      const positions = [0, 3, -3, 6, -6, 9, -9, 11, -11, 14, -14].map<FurniturePlacement>(shift => {
        const offset = turn({ x: inches(shift), z: distance }, item.rotation);
        return { id: `chair-${item.id}`, furnitureId: chair, x: item.x + offset.x,
          z: item.z + offset.z, rotation: (item.rotation + 180) % 360 };
      });
      const seat = positions.find(p => !validateFurnitureLayout(room, [...layout.furniture, p]).length)
        ?? (entry.planSource.status === "verified" ? undefined : positions.find(p => canPlaceFurniture(room, layout.furniture, p)));
      if (seat) layout.furniture.push(seat);
    }
  }
  layouts.sort((a, b) => Number(b.id === (sets === 2 ? "two-sets" : "one-set")) - Number(a.id === (sets === 2 ? "two-sets" : "one-set")));
  return layouts;
}
