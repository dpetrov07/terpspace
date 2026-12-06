import type { FurnitureDefinition } from "@/data/furniture";
import type { WoodMaterials } from "./FurnitureModel";
import { inches } from "@/data/units";

export function DeskModel({ item, wood }: { item: FurnitureDefinition; wood: WoodMaterials }) {
  const { length, depth, height } = item.dimensions;
  if (height === null || item.measurements.worktopHeight === undefined || item.measurements.hutchHeight === undefined || item.measurements.hutchDepth === undefined) return null;
  const trim = inches(2);
  const worktop = item.measurements.worktopHeight;
  const hutchHeight = item.measurements.hutchHeight;
  const hutchDepth = item.measurements.hutchDepth;
  const frame = inches(1.2);
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, worktop - trim / 2, 0]} material={wood.light}>
        <boxGeometry args={[length, trim, depth]} />
      </mesh>
      {[-1, 1].flatMap((side) => [-1, 1].map((end) => <mesh castShadow receiveShadow key={`${side}-${end}`} position={[side * (length / 2 - frame / 2), (worktop - trim) / 2, end * (depth / 2 - frame / 2)]} material={wood.metal}>
        <boxGeometry args={[frame, worktop - trim, frame]} />
      </mesh>))}
      <mesh castShadow receiveShadow position={[0, worktop - inches(8), -depth / 2 + frame / 2]} material={wood.metal}>
        <boxGeometry args={[length - frame * 2, frame, frame]} />
      </mesh>
      {[-1, 1].flatMap((side) => [-1, 1].map((end) => <mesh castShadow receiveShadow key={`${side}-${end}`} position={[side * (length / 2 - frame / 2), worktop + (hutchHeight - trim) / 2, -depth / 2 + (end === -1 ? frame / 2 : hutchDepth - frame / 2)]} material={wood.metal}>
        <boxGeometry args={[frame, hutchHeight - trim, frame]} />
      </mesh>))}
      <mesh castShadow receiveShadow position={[0, height - trim / 2, -depth / 2 + hutchDepth / 2]} material={wood.light}>
        <boxGeometry args={[length, trim, hutchDepth]} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, worktop + inches(13), -depth / 2 + hutchDepth / 2]} material={wood.light}>
        <boxGeometry args={[length - frame * 2, inches(1), hutchDepth - frame * 2]} />
      </mesh>
    </group>
  );
}
