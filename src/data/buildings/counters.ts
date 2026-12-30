import type { FixtureFootprint, Room } from "../room";
import { inches } from "../units";

export function roomCounters(room: Room) {
  return [room, ...room.attachedSpaces?.filter(s => s.kind === "bedroom") ?? []]
    .flatMap(space => space.fixtures.filter(f => f.kind === "counter"));
}

// Local +z faces the room. The render panels and collision boxes share these dimensions.
export function counterGeometry(fixture: FixtureFootprint, supported: boolean) {
  const { width, depth } = fixture;
  const back = -depth / 2;
  const rotation = fixture.front === "z-" ? 180 : 0;
  const panels: { x: number; z: number; width: number; depth: number; bottom: number; top: number; metal?: boolean }[] = [];
  const surfaces = [
    { top: inches(36), depth, thickness: inches(2.5) },
    { top: inches(55), depth: inches(15.5), thickness: inches(.75) },
    { top: inches(69), depth: inches(15.5), thickness: inches(.75) },
  ];
  for (const { top, depth, thickness } of surfaces) {
    panels.push({ x: 0, z: back + depth / 2, width, depth, bottom: top - thickness, top });
  }
  const board = surfaces[0];
  const splash = inches(.75);
  panels.push({ x: 0, z: back + splash / 2, width, depth: splash, bottom: board.top, top: board.top + inches(4) });
  if (supported) for (const side of [-1, 1]) {
    panels.push({ x: side * (width - inches(3)) / 2, z: 0, width: inches(3), depth,
      bottom: 0, top: board.top - board.thickness });
  }
  const rail = inches(.625);
  for (const side of supported ? [-1, 0, 1] : [-1, 1]) {
    const x = side * (width / 2 - inches(5));
    panels.push({ x, z: back + rail / 2, width: inches(1), depth: rail, bottom: inches(44), top: inches(70), metal: true });
    for (const shelf of surfaces.slice(1)) {
      const top = shelf.top - shelf.thickness;
      panels.push({ x, z: back + shelf.depth / 2, width: inches(.625), depth: shelf.depth - 2 * rail,
        bottom: top - inches(.75), top, metal: true });
      panels.push({ x, z: back + rail + inches(1), width: inches(.625), depth: inches(2),
        bottom: top - inches(3), top: top - inches(.75), metal: true });
    }
  }
  const tops = surfaces.map(({ top, depth }) => ({
    id: fixture.id, elevation: top, rotation, width, depth: depth - splash,
    x: fixture.x, z: fixture.z + (rotation ? -1 : 1) * (back + (depth + splash) / 2),
  }));
  return { rotation, panels, tops };
}
