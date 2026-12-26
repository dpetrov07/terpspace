import halls from "./hall-index.json";
import { traditionalHalls } from "./buildings/traditional";
import type { AttachedSpace, FixtureFootprint, Opening, Room, SourceInfo, Wall } from "./room";
import { inches } from "./units";

type RoomDimensions = {
  halfWidth: number;
  halfDepth: number;
  wallThickness: number;
  exteriorThickness?: number;
  door: { x: number; width: number; leafWidth: number; hingeX: number };
  window: { x: number; width: number; innerWidth?: number };
  closets: { side: number; innerX: number; frontZ: number; partition?: number; depth?: number }[];
};

type RoomType = "double" | "single";
type MeasuredFixture = Omit<FixtureFootprint, "source">;
type Representative = {
  description: string;
  walls: Wall[];
  interiorWalls?: Wall[];
  floorOutline?: Room["floorOutline"];
  openings: Omit<Opening, "planSource" | "verticalSource">[];
  fixtures: MeasuredFixture[];
  attachedSpaces?: (Omit<AttachedSpace, "source" | "fixtures"> & { fixtures: MeasuredFixture[] })[];
};
type PublicHall = { id: string; name: string } & (
  { double: RoomDimensions; single: RoomDimensions; representatives?: never }
  | { representatives: Partial<Record<RoomType, Representative>> }
);
const publicHalls = new Map<string, Promise<PublicHall>>();

function loadHall(id: string) {
  const cached = publicHalls.get(id);
  if (cached) return cached;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const request = fetch(`/geometry/${id}`, { signal: controller.signal }).then(response => {
    if (!response.ok) throw new Error("Room geometry unavailable");
    return response.json() as Promise<PublicHall>;
  }).catch(error => {
    publicHalls.delete(id);
    throw error;
  }).finally(() => clearTimeout(timer));
  publicHalls.set(id, request);
  return request;
}
const roomTypes = ["double", "single"] as const;
const labels = { double: "Double", single: "Single" };

export const exactRooms = false;
export const residenceHalls = halls.map(hall => {
  const rooms = roomTypes.filter(type => hall.types.includes(type))
    .map(type => ({ id: `${hall.id}-${type}`, number: labels[type], floor: "" }));
  return { id: hall.id, name: hall.name, featuredRoomId: rooms[0].id, rooms };
});

export async function representativeRooms(hall: typeof residenceHalls[number]) {
  return hall.rooms.map(room => room.id);
}

const source: SourceInfo = { status: "estimated", description: "Representative geometry rebuilt from measured horizontal dimensions." };
const verticalSource: SourceInfo = { status: "placeholder", description: "Heights and sill levels are estimates." };

export async function readRoom(buildingId: string, roomId: string): Promise<Room> {
  const hall = await loadHall(buildingId);
  const type = roomId === `${buildingId}-double` ? "double" : "single";
  const double = type === "double";
  const identity = { id: roomId, buildingId, floor: "", name: `${hall.name} · ${labels[type]} Room`,
    intendedOccupancy: double ? 2 as const : 1 as const, height: inches(96) };
  if (hall.representatives) {
    const model = hall.representatives[type]!;
    const measured: SourceInfo = { status: "verified", description: "Horizontal geometry measured on the architectural plan." };
    const window = traditionalHalls[buildingId] && model.openings.find(o => o.kind === "window");
    const wall = window && model.walls.find(w => w.id === window.wallId);
    const fixture = (item: MeasuredFixture) => ({
      ...item, source: measured,
      x: item.kind === "hvac" && window && wall ? wall.start.x + window.offset : item.x,
    });
    return {
      ...identity, ...model,
      sources: { footprint: measured, height: verticalSource, wallThickness: measured },
      openings: model.openings.map(opening => {
        if (traditionalHalls[buildingId] && opening.id === "door" && opening.swingUnknown) {
          // The plans omit swing arcs. Hinge at the jamb nearest the side wall.
          const entry = model.walls.find(w => w.id === opening.wallId)!;
          const xs = model.walls.map(w => w.start.x);
          const extendsTowardStart = entry.start.x - opening.offset < (Math.min(...xs) + Math.max(...xs)) / 2;
          return {
            ...opening, swingUnknown: false, planSource: measured, verticalSource,
            doorLeaf: {
              width: opening.width, extendsTowardStart, openAngleDegrees: 90,
              hingeOffset: opening.offset + (extendsTowardStart ? 1 : -1) * opening.width / 2,
            },
          };
        }
        const dimensions = traditionalHalls[buildingId] && opening.kind === "window"
          ? { bottom: inches(31), height: Math.min(opening.width * 1.17, inches(58)) }
          : {};
        return { ...opening, ...dimensions, planSource: measured, verticalSource };
      }),
      fixtures: model.fixtures.map(fixture),
      attachedSpaces: model.attachedSpaces?.map(space => ({ ...space, source: measured, fixtures: space.fixtures.map(fixture) })),
      defaultLayout: { source: verticalSource, furniture: [] },
    };
  }
  const spec = hall[type];
  const { halfWidth: x, halfDepth: z, wallThickness, door, window, closets } = spec;
  const walls: Wall[] = [];
  const interiorWalls: Wall[] = [];
  const wall = (id: string, x1: number, z1: number, x2: number, z2: number, thickness = wallThickness): Wall =>
    ({ id, start: { x: x1, z: z1 }, end: { x: x2, z: z2 }, thickness });

  walls.push(wall("exterior", -x, -z, x, -z, spec.exteriorThickness ?? wallThickness));
  for (const side of [1, -1]) {
    if (side === -1) walls.push(wall("entry", x, z, -x, z));
    const wallId = side === 1 ? "right" : "left";
    const closet = closets.find(item => item.side === side);
    if (!closet?.partition) {
      walls.push(wall(wallId, side * x, -side * z, side * x, side * z));
      if (closet) {
        interiorWalls.push({ ...wall(`closet-${wallId}`, side * x, closet.frontZ, side * closet.innerX, closet.frontZ, inches(5)), kind: "interior" });
      }
      continue;
    }
    const { innerX, frontZ, partition } = closet;
    const outerX = side * x, insideX = side * innerX, nearZ = frontZ - partition;
    const segment = (id: string, x1: number, z1: number, x2: number, z2: number, thickness?: number) =>
      side === 1 ? wall(id, x1, z1, x2, z2, thickness) : wall(id, x2, z2, x1, z1, thickness);
    const divider = (id: string, x1: number, z1: number, x2: number, z2: number): Wall =>
      ({ ...segment(`${wallId}-${id}`, x1, z1, x2, z2, double ? partition : wallThickness), height: null });
    const boundary = [
      segment(wallId, outerX, -z, outerX, nearZ),
      divider("partition-front", outerX, nearZ, insideX, nearZ),
      divider("partition-tip", insideX, nearZ, insideX, frontZ),
      divider("partition-back", insideX, frontZ, outerX, frontZ),
      segment(`${wallId}-entry`, outerX, frontZ, outerX, z),
    ];
    walls.push(...(side === 1 ? boundary : boundary.reverse()));
  }

  return {
    ...identity,
    sources: { footprint: source, height: verticalSource, wallThickness: source },
    walls, interiorWalls,
    openings: [
      { id: "door", kind: "door", wallId: "entry", offset: x - door.x, width: door.width, bottom: 0, height: inches(80),
        doorLeaf: { width: door.leafWidth, hingeOffset: x - door.hingeX, extendsTowardStart: door.hingeX < door.x, openAngleDegrees: 90 },
        planSource: source, verticalSource },
      { id: "window", kind: "window", wallId: "exterior", offset: x + window.x, width: window.width, innerWidth: window.innerWidth,
        bottom: inches(34), height: inches(48), planSource: source, verticalSource },
    ],
    fixtures: closets.map(({ side, innerX, frontZ, partition, depth = z - frontZ }) => ({
      id: side > 0 ? "closet-right" : "closet-left", name: "Closet",
      x: side * (x + innerX) / 2, z: z - depth / 2, width: x - innerX, depth,
      front: partition ? "z-" : side > 0 ? "x-" : "x+", source,
    })),
    defaultLayout: { source, furniture: [] },
  };
}
