import { useContext, useEffect, useMemo } from "react";
import { Graphics } from "./graphics";
import { MeshStandardMaterial, PlaneGeometry } from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { traditionalHalls } from "@/data/buildings/traditional";
import { suiteHalls } from "@/data/buildings/suite";
import type { Opening } from "@/data/room";
import { doorSwing } from "@/data/room-geometry";

const mirrored = { color: "#a795a1", mirror: true };
const plain = { color: "#694136", mirror: false };
const frame = new MeshStandardMaterial({ color: "#f5f1e6", roughness: .65 });
const metalFrame = new MeshStandardMaterial({ color: "#aca69c", metalness: .35, roughness: .48 });
const silver = new MeshStandardMaterial({ color: "#d8dadd", metalness: .55, roughness: .28 });
const jamb = .012;

export function entrancePreset(buildingId: string) {
  if (traditionalHalls[buildingId]) return mirrored;
  if (suiteHalls[buildingId]) return plain;
}

export function WallMirror({ width, height }: { width: number; height: number }) {
  const { tier } = useContext(Graphics);
  const high = tier === "High";
  const reflector = useMemo(() => high ? new Reflector(new PlaneGeometry(width, height), {
    color: 0x85898b, textureWidth: 256, textureHeight: 256, multisample: 0,
  }) : null, [width, height, high]);
  useEffect(() => () => {
    reflector?.geometry.dispose();
    reflector?.dispose();
  }, [reflector]);
  return <>
    <mesh material={silver} position={[0, 0, .003]}>
      <boxGeometry args={[width + .006, height + .006, .006]} />
    </mesh>
    {reflector && <primitive object={reflector} position={[0, 0, .007]} />}
  </>;
}

export function EntranceFrame({ opening, depth, metal }: { opening: Opening; depth: number; metal: boolean }) {
  const { width, height } = opening;
  const paint = metal ? metalFrame : frame;
  return <>
    {[-1, 1].map(side => <mesh key={side} material={paint} position={[side * (width - jamb) / 2, 0, -depth / 2]}>
      <boxGeometry args={[jamb, height, depth + .012]} />
    </mesh>)}
    <mesh material={paint} position={[0, (height - jamb) / 2, -depth / 2]}>
      <boxGeometry args={[width - 2 * jamb, jamb, depth + .012]} />
    </mesh>
    {!opening.closetDoor && <mesh material={silver} position={[0, -height / 2 + .003, -depth / 2]}>
      <boxGeometry args={[width - 2 * jamb, .006, depth]} />
    </mesh>}
  </>;
}

export function EntranceDoor({ opening, paint, mirror, closed, openForWalk, depth }: {
  opening: Opening; paint: MeshStandardMaterial; mirror: boolean; closed: boolean; openForWalk: boolean; depth: number;
}) {
  const { direction, angle } = doorSwing(opening, openForWalk);
  const flush = closed && !opening.closetDoor;
  const bottom = flush ? .006 : .012;
  const width = opening.width - 2 * (jamb + (flush ? 0 : .002));
  const height = opening.height - jamb - bottom;
  const hinge = opening.offset - direction * width / 2;
  const rotation = closed ? 0 : -direction * (angle ?? 90) * Math.PI / 180;
  const thickness = Math.min(.04, depth);
  const reverse = (angle ?? 90) < 0;
  const faceZ = reverse ? thickness : 0;
  return <group position={[hinge, bottom, reverse ? -depth : 0]} rotation={[0, rotation, 0]}>
    <mesh castShadow receiveShadow material={paint} position={[direction * width / 2, height / 2, faceZ - thickness / 2]}>
      <boxGeometry args={[width, height, thickness]} />
    </mesh>
    {([.2, height / 2, height - .2]).map(y => <mesh key={y} material={silver} position={[-direction * .002, y, 0]}>
      <cylinderGeometry args={[.007, .007, .1, 12]} />
    </mesh>)}
    {mirror && <group position={[direction * width / 2, height * .56, 0]}><WallMirror width={.29} height={1.15} /></group>}
    {[-1, 1].map(face => <group key={face} position={[direction * (width - .075), .91, faceZ + (face === 1 ? 0 : -thickness)]}>
      <mesh material={silver} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, face * .005]}>
        <cylinderGeometry args={[.034, .034, .01, 24]} />
      </mesh>
      <mesh material={silver} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, face * .031]}>
        <cylinderGeometry args={[.012, .012, .042, 16]} />
      </mesh>
      {mirror ? <mesh material={silver} position={[0, 0, face * .058]}>
        <sphereGeometry args={[.027, 20, 12]} />
      </mesh> : <mesh material={silver} position={[-direction * .05, 0, face * .054]}>
        <boxGeometry args={[.125, .019, .022]} />
      </mesh>}
    </group>)}
  </group>;
}
