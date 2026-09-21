export type WallSide = "north" | "south" | "east" | "west";
export type FurnitureKind = "bed" | "desk" | "dresser";

export type Opening = {
  kind: "door" | "window";
  wall: WallSide;
  center: number;
  width: number;
  bottom: number;
  height: number;
};

export type FurniturePlacement = {
  id: string;
  kind: FurnitureKind;
  x: number;
  z: number;
  rotation: number;
};

// All distances are inches. The room is centered on x/z, with north at negative z.
export type Room = {
  id: string;
  name: string;
  size: { width: number; depth: number; height: number };
  openings: Opening[];
  furniture: FurniturePlacement[];
};
