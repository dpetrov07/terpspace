import type { AttachedSpace, FixtureFootprint } from "@/data/room";
import { inches } from "@/data/units";

type Side = "x-" | "x+" | "z-" | "z+";
export type BathroomFixture = { kind: "sink" | "toilet" | "shower"; x: number; z: number; width: number; depth: number; front: Side; partitionSide?: -1 | 1 };
export type ShowerPartition = { x: number; z: number; width: number; depth: number };

export function bathroomPlacement(space: AttachedSpace): { fixtures: BathroomFixture[]; partition?: ShowerPartition } {
  const symbols = space.fixtures.filter((fixture): fixture is FixtureFootprint & { kind: BathroomFixture["kind"] } =>
    fixture.kind === "shower" || fixture.kind === "sink" || fixture.kind === "toilet");
  if (space.source.status === "verified") {
    return { fixtures: symbols.map((fixture) => ({ ...fixture, front: fixture.front ?? "z+" })) };
  }
  const xs = space.walls.flatMap((wall) => [wall.start.x, wall.end.x]);
  const zs = space.walls.flatMap((wall) => [wall.start.z, wall.end.z]);
  const bounds = { "x-": Math.min(...xs), "x+": Math.max(...xs), "z-": Math.min(...zs), "z+": Math.max(...zs) };
  const distance = (f: FixtureFootprint, side: Side) => Math.abs((side[0] === "x" ? f.x : f.z) - bounds[side]);
  const inside = (side: Side) => side.endsWith("-") ? 1 : -1;
  const shower = symbols.find((f) => f.kind === "shower");
  const toilet = symbols.find((f) => f.kind === "toilet");
  const sink = symbols.find((f) => f.kind === "sink");
  if (!shower || !toilet || !sink) return { fixtures: [] };
  const cornerX: Side = distance(shower, "x-") < distance(shower, "x+") ? "x-" : "x+";
  const cornerZ: Side = distance(shower, "z-") < distance(shower, "z+") ? "z-" : "z+";
  const back = distance(toilet, cornerX) > distance(toilet, cornerZ) ? cornerX : cornerZ;
  const side = back[0] === "x" ? cornerZ : cornerX;
  const showerWidth = Math.max(inches(36), back[0] === "z" ? shower.width : shower.depth);
  const showerDepth = Math.max(inches(36), back[0] === "z" ? shower.depth : shower.width);
  const width = Math.min(showerWidth, (back[0] === "z" ? bounds["x+"] - bounds["x-"] : bounds["z+"] - bounds["z-"]) / 2);
  const depth = showerDepth;
  const showerX = back[0] === "x" ? bounds[back] + inside(back) * depth / 2 : bounds[side] + inside(side) * width / 2;
  const showerZ = back[0] === "z" ? bounds[back] + inside(back) * depth / 2 : bounds[side] + inside(side) * width / 2;
  const partition: ShowerPartition = back[0] === "z"
    ? { x: bounds[side] + inside(side) * width, z: bounds[back] + inside(back) * depth / 2, width: inches(3), depth }
    : { x: bounds[back] + inside(back) * depth / 2, z: bounds[side] + inside(side) * width, width: depth, depth: inches(3) };
  const sinkWidth = inches(27), sinkDepth = inches(20);
  const sinkX = back[0] === "z" ? sink.x : bounds[back] + inside(back) * sinkDepth / 2;
  const sinkZ = back[0] === "x" ? sink.z : bounds[back] + inside(back) * sinkDepth / 2;
  const toiletSide = (["x-", "x+", "z-", "z+"] as Side[]).sort((a, b) => distance(toilet, a) - distance(toilet, b))[0];
  const toiletDepth = inches(30), toiletWidth = inches(15);
  const toiletX = toiletSide[0] === "x" ? bounds[toiletSide] + inside(toiletSide) * toiletDepth / 2 : toilet.x;
  const toiletZ = toiletSide[0] === "z" ? bounds[toiletSide] + inside(toiletSide) * toiletDepth / 2 : toilet.z;
  const front = (wall: Side): Side => ({ "x-": "x+", "x+": "x-", "z-": "z+", "z+": "z-" })[wall] as Side;
  const showerFront = front(back);
  const angle = { "z+": 0, "z-": Math.PI, "x+": Math.PI / 2, "x-": -Math.PI / 2 }[showerFront];
  const partitionSide = Math.sign((partition.x - showerX) * Math.cos(angle) - (partition.z - showerZ) * Math.sin(angle)) as -1 | 1;
  return { fixtures: [
    { kind: "shower", x: showerX, z: showerZ, width, depth, front: showerFront, partitionSide },
    { kind: "sink", x: sinkX, z: sinkZ, width: sinkWidth, depth: sinkDepth, front: front(back) },
    { kind: "toilet", x: toiletX, z: toiletZ, width: toiletWidth, depth: toiletDepth, front: front(toiletSide) },
  ], partition };
}
