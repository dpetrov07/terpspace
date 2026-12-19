import halls from "./public-halls.json";
import type { Room, SourceInfo } from "./room";
import { inches } from "./units";

export const exactRooms = false;
export const residenceHalls = halls.map(({ id, name }) => ({
  id, name, featuredRoomId: `${id}-double`,
  rooms: ["Double", "Single"].map(number => ({ id: `${id}-${number.toLowerCase()}`, number, floor: "" })),
}));

export async function representativeRooms(hall: typeof residenceHalls[number]) {
  return hall.rooms.map(room => room.id);
}

const source: SourceInfo = { status: "estimated", description: "Illustrative dimensions for planning only." };

export async function readRoom(buildingId: string, roomId: string): Promise<Room> {
  const hall = halls.find(h => h.id === buildingId)!;
  const double = roomId === `${buildingId}-double`;
  const [width, depth] = double ? hall.double : hall.single;
  const x = inches(width * 6), z = inches(depth * 6);
  const corners = [{ x: -x, z: -z }, { x, z: -z }, { x, z }, { x: -x, z }];
  return {
    id: roomId, buildingId, floor: "", name: `${hall.name} · ${double ? "Double" : "Single"} Room`,
    intendedOccupancy: double ? 2 : 1, height: inches(96),
    sources: { footprint: source, height: source, wallThickness: source },
    walls: ["exterior", "right", "entry", "left"].map((id, i) => ({
      id, start: corners[i], end: corners[(i + 1) % 4], thickness: inches(5),
    })),
    openings: [
      { id: "door", kind: "door", wallId: "entry", offset: x, width: inches(36), bottom: 0, height: inches(80),
        doorLeaf: { width: inches(36), hingeOffset: x - inches(18), extendsTowardStart: false, openAngleDegrees: 90 },
        planSource: source, verticalSource: source },
      { id: "window", kind: "window", wallId: "exterior", offset: x, width: inches(54), bottom: inches(30),
        height: inches(54), planSource: source, verticalSource: source },
    ],
    fixtures: [], defaultLayout: { source, furniture: [] },
  };
}
