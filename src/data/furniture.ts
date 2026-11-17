import type { FurnitureKind, SourceInfo } from "./room";
import { inches } from "./units";

// Retained from the prototype; the supplied plans contain no furniture schedule.
const footprintSource: SourceInfo = {
  status: "placeholder",
  description: "Previously supplied UMD footprints; original reference is missing and these plans do not verify them.",
};
const heightSource: SourceInfo = {
  status: "placeholder",
  description: "Prototype furniture heights; real measurements needed.",
};

export const furniture: Record<
  FurnitureKind,
  { name: string; length: number; depth: number; height: number; sources: { footprint: SourceInfo; height: SourceInfo } }
> = {
  bed: { name: "Bed", length: inches(85), depth: inches(39), height: inches(25), sources: { footprint: footprintSource, height: heightSource } },
  desk: { name: "Desk", length: inches(42), depth: inches(24), height: inches(30), sources: { footprint: footprintSource, height: heightSource } },
  dresser: { name: "Dresser", length: inches(30), depth: inches(24), height: inches(30), sources: { footprint: footprintSource, height: heightSource } },
};
