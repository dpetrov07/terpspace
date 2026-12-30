import type { Opening, Room, Wall } from "./room";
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

export function isStall(room: Room, opening: Opening) {
  return room.buildingId === "oakland" ? opening.id === "bathroom-toilet-door"
    : room.buildingId === "prince-frederick" && (opening.id === "shower-vanity-door" || opening.id === "toilet-vanity-door");
}

export function stallGeometry(wall: Wall, opening: Opening) {
  const { direction, angle } = doorSwing(opening);
  const length = Math.hypot(wall.end.x - wall.start.x, wall.end.z - wall.start.z);
  const rotation = -Math.atan2(wall.end.z - wall.start.z, wall.end.x - wall.start.x);
  const hinge = opening.offset - direction * opening.width / 2;
  const gap = inches(.25);
  const width = opening.width - inches(.75);
  const depth = inches(1);
  const pivot = Math.sign(angle!) * depth / 2;
  const open = -direction * angle! * Math.PI / 180;
  return { length, rotation, hinge, direction, width, depth, pivot, open, center: direction * (width / 2 + gap) };
}

export function roomBounds(room: Room) {
  const walls = [...room.walls, ...(room.attachedSpaces?.flatMap((space) => space.walls) ?? [])];
  const xs = walls.map((wall) => wall.start.x);
  const zs = walls.map((wall) => wall.start.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return { width: maxX - minX, depth: maxZ - minZ, centerX: (minX + maxX) / 2, centerZ: (minZ + maxZ) / 2 };
}
