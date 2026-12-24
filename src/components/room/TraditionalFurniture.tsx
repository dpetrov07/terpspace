import { RoundedBox } from "@react-three/drei";
import type { MeshStandardMaterial } from "three";
import { furniture, type FurnitureDefinition } from "@/data/furniture";
import { inches } from "@/data/units";
import type { WoodMaterials } from "./FurnitureModel";

type Triple = [number, number, number];

function Board({ at, size, material, tilt = 0 }: { at: Triple; size: Triple; material: MeshStandardMaterial; tilt?: number }) {
  return <mesh castShadow receiveShadow material={material} position={at.map(inches) as Triple} rotation={[tilt, 0, 0]}>
    <boxGeometry args={size.map(inches) as Triple} />
  </mesh>;
}

export function TraditionalFurniture({ item, wood, lift }: { item: FurnitureDefinition; wood: WoodMaterials; lift: number }) {
  const { length: w, depth: d, height: h } = item.original.dimensions;
  const { light, upright, warm, metal } = wood;
  const half = w / 2;
  if (item.category === "bed") {
    const top = item.original.measurements.supportHeight + lift / inches(1);
    const mattress = furniture["traditional-mattress"].dimensions;
    const thickness = item.measurements.illustratedMattressThickness;
    return <>
      {[-1, 1].map(side => <group key={side}>
        <Board at={[0, top - 1.5, side * (d / 2 - 1)]} size={[w - 4, 3, 1.25]} material={metal} />
        {[-1, 1].map(end => {
          const height = end === 1 ? h! : item.original.measurements.footboardHeight;
          return <group key={end}>
            <Board at={[end * (half - 1), height / 2, side * (d / 2 - 1)]} size={[2, height, 2]} material={upright} />
            {[10, 19, 28].filter(y => y < height - 2).map(y => <Board key={y} at={[end * (half - 2), y, side * (d / 2 - 1)]} size={[.12, .6, .6]} material={metal} />)}
          </group>;
        })}
      </group>)}
      <Board at={[half - 1, h! - 2.5, 0]} size={[1, 5, d - 4]} material={light} />
      <Board at={[-half + 1, 21, 0]} size={[1, 4, d - 4]} material={light} />
      <Board at={[0, top - .5, 0]} size={[w - 4, 1, d - 2]} material={metal} />
      <RoundedBox castShadow receiveShadow args={[mattress.length, thickness, mattress.depth]} position={[0, inches(top) + thickness / 2, 0]} radius={inches(1.25)} smoothness={3}>
        <meshPhysicalMaterial color="#192942" roughness={.68} sheen={.35} sheenColor="#51637c" />
      </RoundedBox>
      {[-1, 1].map(side => <mesh key={side} position={[0, inches(top + 1), inches(side * 17.95)]}>
        <boxGeometry args={[inches(73), inches(.22), inches(.12)]} /><meshStandardMaterial color="#2e4059" />
      </mesh>)}
    </>;
  }
  if (item.category === "desk") {
    const { worktopHeight: top, hutchDepth: shelf } = item.original.measurements;
    const rear = (shelf - d) / 2;
    return <>
      <Board at={[0, top - .5, 0]} size={[w, 1, d]} material={light} />
      {[-1, 1].map(side => <group key={side}>
        <Board at={[side * (half - .5), (top - 1) / 2, 0]} size={[1, top - 1, d - 1]} material={upright} />
        <Board at={[side * (half - .7), (h! + top) / 2, rear]} size={[1, h! - top, shelf]} material={upright} />
      </group>)}
      <Board at={[0, top - 2.5, d / 2 - 1]} size={[w - 2, 3, .85]} material={warm} />
      <Board at={[0, 17, -d / 2 + 1]} size={[w - 2, 12, .8]} material={light} />
      <Board at={[0, h! - 1.8, -d / 2 + .5]} size={[w - 2, 3.6, 1]} material={light} />
      <Board at={[0, top + 17, rear]} size={[w - 2, 1, shelf]} material={light} />
      <Board at={[0, top + 12, -d / 2 + .4]} size={[w - 2, 24, .5]} material={warm} />
      {[top + 3, top + 14, top + 20].map(y => <mesh key={y} position={[inches(-half + 4), inches(y), inches(-d / 2 + .75)]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[inches(1.1), inches(1.1), inches(.3), 24]} /><meshStandardMaterial color="#282827" />
      </mesh>)}
    </>;
  }
  if (item.category === "dresser") {
    const row = (h! - 3) / 5;
    return <>
      <Board at={[0, (h! - 1) / 2, -1]} size={[w - 1, h! - 1, d - 2]} material={warm} />
      <Board at={[0, h! - .5, 0]} size={[w, 1, d]} material={light} />
      {[-1, 1].map(s => <Board key={s} at={[s * (half - .58), (h! - 1) / 2, 0]} size={[.85, h! - 1, d - .5]} material={upright} />)}
      {[0, 1, 2, 3, 4].map(i => <group key={i}>
        <Board at={[0, 2 + (i + .5) * row, d / 2 - .7]} size={[w - 2.2, row - .46, 1]} material={light} />
        <Board at={[0, 2 + (i + 1) * row - .5, d / 2 - .12]} size={[w - 2, .7, .24]} material={warm} />
      </group>)}
    </>;
  }
  const seat = item.original.measurements.seatHeight;
  return <>
    {[-1, 1].map(side => <group key={side}>
      {[-1, 1].map(end => <Board key={end} at={[side * (half - 1), (seat - 2) / 2, end * 7.5]} size={[1.3, seat - 2, 1.5]} tilt={-end * .18} material={upright} />)}
      <Board at={[side * (half - 1), seat - 3, 0]} size={[1.25, 2.5, d - 3]} material={light} />
      <Board at={[side * (half - 1), (h! + seat) / 2, -8.5]} size={[1.35, h! - seat, 1.4]} tilt={-.12} material={upright} />
    </group>)}
    {[-1, 1].map(end => <Board key={end} at={[0, seat - 3, end * 8]} size={[w - 2, 2.5, 1.25]} material={light} />)}
    <RoundedBox args={[inches(w - 1), inches(2.5), inches(d - 3)]} radius={inches(.9)} smoothness={3} position={[0, inches(seat - 1.25), 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#524f4e" roughness={.94} />
    </RoundedBox>
    <RoundedBox args={[inches(w - 3), inches(10), inches(2.5)]} radius={inches(1)} smoothness={3} position={[0, inches(h! - 5.5), -inches(8)]} rotation={[-.12, 0, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#686363" roughness={.95} />
    </RoundedBox>
  </>;
}
