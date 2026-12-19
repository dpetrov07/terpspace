import type { Opening, Room } from "./room";
import { inches } from "./units";

export function doorSwing(opening: Opening) {
  const leaf = opening.doorLeaf;
  const direction = leaf && leaf.hingeOffset > opening.offset ? -1 : 1;
  return {
    direction,
    hinge: opening.offset - direction * opening.width / 2,
    width: leaf?.width ?? opening.width - inches(2),
  };
}

export function roomBounds(room: Room) {
  const walls = [...room.walls, ...(room.attachedSpaces?.flatMap((space) => space.walls) ?? [])];
  const xs = walls.map((wall) => wall.start.x);
  const zs = walls.map((wall) => wall.start.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return { width: maxX - minX, depth: maxZ - minZ, centerX: (minX + maxX) / 2, centerZ: (minZ + maxZ) / 2 };
}
