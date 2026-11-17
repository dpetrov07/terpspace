import type { Room } from "./room";

export function roomBounds(room: Room) {
  const xs = room.walls.map((wall) => wall.start.x);
  const zs = room.walls.map((wall) => wall.start.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return { width: maxX - minX, depth: maxZ - minZ, centerX: (minX + maxX) / 2, centerZ: (minZ + maxZ) / 2 };
}

export function roomAreaSquareFeet(room: Room) {
  const area = room.walls.reduce((sum, wall) => sum + wall.start.x * wall.end.z - wall.end.x * wall.start.z, 0) / 2;
  return Math.abs(area) / 0.3048 ** 2;
}
