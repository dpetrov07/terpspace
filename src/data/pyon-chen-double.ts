import type { Room } from "./room";

// Placeholder room and opening measurements. Replace these values when a measured plan is available.
export const pyonChenDouble: Room = {
  id: "pyon-chen-double",
  name: "Pyon-Chen Double",
  size: { width: 144, depth: 216, height: 96 },
  openings: [
    { kind: "window", wall: "north", center: 0, width: 32, bottom: 34, height: 48 },
    { kind: "door", wall: "south", center: 0, width: 36, bottom: 0, height: 80 },
  ],
  furniture: [
    { id: "bed-left", kind: "bed", x: -48, z: -55, rotation: 90 },
    { id: "bed-right", kind: "bed", x: 48, z: -55, rotation: 90 },
    { id: "desk-left", kind: "desk", x: -54, z: 60, rotation: 90 },
    { id: "desk-right", kind: "desk", x: 54, z: 60, rotation: 90 },
    { id: "dresser-left", kind: "dresser", x: -54, z: 4, rotation: 90 },
    { id: "dresser-right", kind: "dresser", x: 54, z: 4, rotation: 90 },
  ],
};
