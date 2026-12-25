import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Group, MeshStandardMaterial } from "three";
import type { AttachedSpace, Room, Wall } from "@/data/room";
import { containsPoint } from "@/lib/furniture-placement";
import { isStall } from "@/data/room-geometry";
import { Pipe, yellow, trim } from "./SuiteFixtures";

const cream = new MeshStandardMaterial({ color: "#ede1c9", roughness: .78 });

function WallFinish({ room, space, wall, inside, partition }: {
  room: Room; space: AttachedSpace; wall: Wall; inside: boolean; partition: boolean;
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
    if (group.current) group.current.visible = inside || shared || (camera.position.z - start.z) * dx - (camera.position.x - start.x) * dz >= -.1;
  });
  const sink = space.fixtures.find(f => f.kind === "sink");
  const side = sink && (sink.front?.startsWith("z") ? dx === 0 : dz === 0);
  const bar = side && spans.find(s => s.bottom === 0 && s.right - s.left > .85 && s.top > 1.5);
  return <group ref={group} position={[start.x, 0, start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
    {(partition ? [-1, 1] : [1]).map(face => <group key={face} position={[0, 0, face * (partition ? wall.thickness / 2 : 0)]}>
      {spans.map(({ left, right, bottom, top }, index) => {
        const width = right - left;
        const rail = .88;
        const lower = Math.min(rail, top);
        const upper = Math.max(rail, bottom);
        return <group key={index} position={[(left + right) / 2, 0, 0]}>
          {top > upper && <mesh receiveShadow position={[0, (top + upper) / 2, face * .002]} material={yellow}>
            <boxGeometry args={[width, top - upper, .004]} />
          </mesh>}
          {lower > bottom && <mesh receiveShadow position={[0, (bottom + lower) / 2, face * .004]} material={cream}>
            <boxGeometry args={[width, lower - bottom, .008]} />
          </mesh>}
          {bottom === 0 && <mesh receiveShadow position={[0, .045, face * .01]} material={trim}><boxGeometry args={[width, .09, .02]} /></mesh>}
          {bottom < rail && top > rail && <mesh castShadow receiveShadow position={[0, rail, face * .012]} material={trim}><boxGeometry args={[width, .045, .024]} /></mesh>}
        </group>;
      })}
      {bar && !partition && <group position={[(bar.left + bar.right) / 2, 1.36, 0]}>
        <Pipe at={[0, 0, .07]} length={.56} radius={.009} axis="x" />
        {[-1, 1].map(s => <Pipe key={s} at={[s * .27, 0, .035]} length={.07} radius={.015} axis="z" />)}
      </group>}
    </group>)}
  </group>;
}

export function SuiteWalls({ room, space, inside }: { room: Room; space: AttachedSpace; inside: boolean }) {
  const partitions = room.interiorWalls?.filter(w => w.kind === "interior" && !room.openings.some(o => o.wallId === w.id && isStall(room, o)) && containsPoint(space, {
    x: (w.start.x + w.end.x) / 2, z: (w.start.z + w.end.z) / 2,
  }));
  return <>
    {space.walls.map(wall => <WallFinish key={wall.id} room={room} space={space} wall={wall} inside={inside} partition={false} />)}
    {partitions?.map(wall => <WallFinish key={wall.id} room={room} space={space} wall={wall} inside={inside} partition />)}
  </>;
}
