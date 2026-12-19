import halls from "./public-halls.json";
import type { Room, SourceInfo, Wall } from "./room";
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

export const exactRooms = false;
export const residenceHalls = halls.map(({ id, name }) => ({
  id, name, featuredRoomId: `${id}-double`,
  rooms: ["Double", "Single"].map(number => ({ id: `${id}-${number.toLowerCase()}`, number, floor: "" })),
}));

export async function representativeRooms(hall: typeof residenceHalls[number]) {
  return hall.rooms.map(room => room.id);
}

const source: SourceInfo = { status: "estimated", description: "Representative geometry rebuilt from measured horizontal dimensions." };
const verticalSource: SourceInfo = { status: "placeholder", description: "Heights and sill levels are estimates." };

export async function readRoom(buildingId: string, roomId: string): Promise<Room> {
  const hall = halls.find(h => h.id === buildingId)!;
  const double = roomId === `${buildingId}-double`;
  const spec: RoomDimensions = double ? hall.double : hall.single;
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
    id: roomId, buildingId, floor: "", name: `${hall.name} · ${double ? "Double" : "Single"} Room`,
    intendedOccupancy: double ? 2 : 1, height: inches(96),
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
