import type { FurnitureKind } from "./room";

// UMD footprint dimensions in inches. Heights are temporary model estimates.
export const furniture: Record<
  FurnitureKind,
  { name: string; length: number; depth: number; height: number }
> = {
  bed: { name: "Bed", length: 85, depth: 39, height: 25 },
  desk: { name: "Desk", length: 42, depth: 24, height: 30 },
  dresser: { name: "Dresser", length: 30, depth: 24, height: 30 },
};
