import type { Opening, Room } from "./room";
import { inches } from "./units";

export function doorSwing(opening: Opening, openForWalk = false) {
  const leaf = opening.doorLeaf;
  const direction = leaf && leaf.hingeOffset > opening.offset ? -1 : 1;
  return {
    direction,
    hinge: opening.planSource.status === "verified" && leaf ? leaf.hingeOffset : opening.offset - direction * opening.width / 2,
    width: leaf?.width ?? opening.width - inches(2),
    angle: openForWalk && leaf && Math.abs(leaf.openAngleDegrees) < 30
      ? Math.sign(leaf.openAngleDegrees) * 90 : leaf?.openAngleDegrees,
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
