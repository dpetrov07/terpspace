import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Group, type ExtrudeGeometry } from "three";
import type { AttachedSpace, Room, Wall } from "@/data/room";
import { containsPoint } from "@/lib/furniture-placement";
import { isStall } from "@/data/room-geometry";
import { inches } from "@/data/units";
import { oaklandShowerBounds, Pipe, trim } from "./SuiteFixtures";

// Assign paint to the extruded faces themselves, including returns and door reveals.
export function finishWallFaces(geometry: ExtrudeGeometry, room: Room, wall: Wall, back: number) {
  const bathrooms = room.attachedSpaces?.filter(space => space.kind === "bathroom") ?? [];
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const { position, normal } = geometry.attributes;
  // Sample past the small offset between the drawn wall and the opposite room face.
  const probe = inches(1.25);
  geometry.clearGroups();
  for (let i = 0; i < position.count; i += 3) {
    const along = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3 + normal.getX(i) * probe;
    const across = back + (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3 + normal.getZ(i) * probe;
    const point = {
      x: wall.start.x + (along * dx - across * dz) / length,
      z: wall.start.z + (along * dz + across * dx) / length,
    };
    const paint = normal.getY(i) === 0 && bathrooms.some(space => containsPoint(space, point)) ? 1 : 0;
    const last = geometry.groups.at(-1);
    if (last?.materialIndex === paint) last.count += 3;
    else geometry.addGroup(i, 3, paint);
  }
}

function WallFinish({ room, space, wall, inside, transparent, partition }: {
  room: Room; space: AttachedSpace; wall: Wall; inside: boolean; transparent: boolean; partition: boolean;
}) {
  const group = useRef<Group>(null);
  const { start, end } = wall;
  const length = Math.hypot(end.x - start.x, end.z - start.z);
  const dx = (end.x - start.x) / length, dz = (end.z - start.z) / length;
  const walls = [...room.walls, ...room.attachedSpaces!.flatMap(s => s.walls), ...room.interiorWalls ?? []];
  const cuts = room.openings.flatMap(o => {
    const host = walls.find(w => w.id === o.wallId)!;
    const x = host.end.x - host.start.x, z = host.end.z - host.start.z;
    if (Math.abs(dx * z - dz * x) > .001) return [];
    const sx = host.start.x - start.x, sz = host.start.z - start.z;
    if (Math.abs(dx * sz - dz * sx) > host.thickness + .01) return [];
    const center = sx * dx + sz * dz + Math.sign(dx * x + dz * z) * o.offset;
    const left = Math.max(0, center - o.width / 2), right = Math.min(length, center + o.width / 2);
    return left < right ? [{ left, right, bottom: o.bottom, top: o.bottom + o.height }] : [];
  }).sort((a, b) => a.left - b.left);
  const spans: typeof cuts = [];
  let from = 0;
  for (const cut of cuts) {
    if (cut.left > from) spans.push({ left: from, right: cut.left, bottom: 0, top: room.height });
    if (cut.bottom) spans.push({ ...cut, top: cut.bottom });
    spans.push({ ...cut, bottom: cut.top, top: room.height });
    from = cut.right;
  }
  if (from < length) spans.push({ left: from, right: length, bottom: 0, top: room.height });
  const shared = partition || wall.render === false || wall.kind === "interior";
  useFrame(({ camera }) => {
    if (group.current) group.current.visible = inside || shared || (!transparent &&
      (camera.position.z - start.z) * dx - (camera.position.x - start.x) * dz >= -inches(4));
  });
  const sink = space.fixtures.find(f => f.kind === "sink");
  const side = sink && (sink.front?.startsWith("z") ? dx === 0 : dz === 0);
  const bar = side && spans.find(s => s.bottom === 0 && s.right - s.left > .85 && s.top > 1.5);
  const barCenter = bar ? (bar.left + bar.right) / 2 : undefined;
  // Stop the base and chair rails at the built-in enclosure instead of running them through it.
  if (room.buildingId === "oakland" && !partition && space.fixtures.some(f => f.kind === "shower")) {
    const box = oaklandShowerBounds(space, room.interiorWalls ?? []);
    const touches = dx === 0 ? [box.left, box.right].some(x => Math.abs(x - start.x) < .001)
      : [box.top, box.bottom].some(z => Math.abs(z - start.z) < .001);
    if (touches) {
      const a = (box.left - start.x) * dx + (box.top - start.z) * dz;
      const b = (box.right - start.x) * dx + (box.bottom - start.z) * dz;
      for (const span of spans) {
        if (span.left < Math.min(a, b)) span.right = Math.min(span.right, Math.min(a, b));
        else span.left = Math.max(span.left, Math.max(a, b));
      }
    }
  }
  return <group ref={group} position={[start.x, 0, start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
    {(partition ? [-1, 1] : [1]).map(face => <group key={face} position={[0, 0, face * (partition ? wall.thickness / 2 : 0)]}>
      {spans.map(({ left, right, bottom, top }, index) => {
        const width = right - left;
        if (width <= 0) return null;
        const rail = .88;
        return <group key={index} position={[(left + right) / 2, 0, 0]}>
          {bottom === 0 && <mesh receiveShadow position={[0, .045, face * .01]} material={trim}><boxGeometry args={[width, .09, .02]} /></mesh>}
          {bottom < rail && top > rail && <mesh castShadow receiveShadow position={[0, rail, face * .012]} material={trim}><boxGeometry args={[width, .045, .024]} /></mesh>}
        </group>;
      })}
      {barCenter !== undefined && !partition && <group position={[barCenter, 1.36, 0]}>
        <Pipe at={[0, 0, .07]} length={.56} radius={.009} axis="x" />
        {[-1, 1].map(s => <Pipe key={s} at={[s * .27, 0, .035]} length={.07} radius={.015} axis="z" />)}
      </group>}
    </group>)}
  </group>;
}

export function SuiteWalls({ room, space, inside, transparent }: { room: Room; space: AttachedSpace; inside: boolean; transparent: boolean }) {
  const partitions = room.interiorWalls?.filter(w => w.kind === "interior" && !room.openings.some(o => o.wallId === w.id && isStall(room, o)) && containsPoint(space, {
    x: (w.start.x + w.end.x) / 2, z: (w.start.z + w.end.z) / 2,
  }));
  return <>
    {space.walls.map(wall => <WallFinish key={wall.id} room={room} space={space} wall={wall} inside={inside} transparent={transparent} partition={false} />)}
    {partitions?.map(wall => <WallFinish key={wall.id} room={room} space={space} wall={wall} inside={inside} transparent={transparent} partition />)}
  </>;
}
