import type { Room } from "./room";
import { inches } from "./units";

// Normalize planner geometry after source extraction, leaving the source trace intact.
export function normalizeRoomGeometry(room: Room): Room {
  const walls = new Map(room.walls.map((wall) => [wall.id, wall]));
  return {
    ...room,
    openings: room.openings.map((opening) => {
      if (opening.kind !== "window" && opening.id !== "door") return opening;
      const wall = walls.get(opening.wallId);
      if (!wall) return opening;
      const length = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z);
      const offset = length / 2;
      const width = opening.kind === "window" ? Math.round(opening.width / inches(1)) * inches(1) : opening.width;
      const hingeAtEnd = opening.doorLeaf && opening.doorLeaf.hingeOffset > opening.offset;
      return {
        ...opening, offset, width,
        doorLeaf: opening.doorLeaf ? { ...opening.doorLeaf, width,
          hingeOffset: offset + (hingeAtEnd ? width / 2 : -width / 2),
          extendsTowardStart: !!hingeAtEnd } : undefined,
      };
    }),
  };
}
