import { RoundedBox } from "@react-three/drei";
import { furniture, type FurnitureId } from "@/data/furniture";
import type { FurnitureDefinition } from "@/data/furniture";
import type { WoodMaterials } from "./FurnitureModel";
import { inches } from "@/data/units";

export function BunkBedModel({ item, wood }: { item: FurnitureDefinition; wood: WoodMaterials }) {
  const { length, depth, height } = item.dimensions;
  if (height === null) return null;
  const trim = inches(2);
  return <group>
    {[-1, 1].flatMap((end) => [-1, 1].map((side) => <mesh castShadow receiveShadow key={`${end}-${side}`} position={[end * (length / 2 - trim / 2), height / 2, side * (depth / 2 - trim / 2)]} material={wood.upright}>
      <boxGeometry args={[trim, height, trim]} />
    </mesh>))}
    {[height * 0.2, height * 0.7].map((level) => <group key={level}>
      <mesh castShadow receiveShadow position={[0, level, 0]} material={wood.light}><boxGeometry args={[length - trim * 2, inches(1.5), depth - trim * 2]} /></mesh>
      {[-1, 1].map((side) => <mesh castShadow receiveShadow key={side} position={[0, level, side * (depth / 2 - trim / 2)]} material={wood.metal}><boxGeometry args={[length - trim * 2, inches(2), inches(1.2)]} /></mesh>)}
    </group>)}
    {[-1, 1].map((end) => <mesh castShadow receiveShadow key={end} position={[end * (length / 2 - trim / 2), height - inches(5), 0]} material={wood.metal}><boxGeometry args={[inches(1.2), inches(1.5), depth - trim * 2]} /></mesh>)}
  </group>;
}

export function BedModel({ item, wood }: { item: FurnitureDefinition; wood: WoodMaterials }) {
  const { length, depth, height } = item.dimensions;
  if (height === null || item.measurements.supportHeight === undefined) return null;
  const trim = inches(2);
  const support = item.measurements.supportHeight;
  const mattress = item.mattressId ? furniture[item.mattressId as FurnitureId] : undefined;
  const mattressThickness = item.measurements.illustratedMattressThickness;
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, support - trim / 2, 0]} material={wood.light}>
        <boxGeometry args={[length - trim * 2, trim, depth - trim * 2]} />
      </mesh>
      {[-1, 1].flatMap((end) => [-1, 1].map((side) => {
        const postHeight = end === 1 ? height : item.measurements.footboardHeight ?? height;
        return (
          <mesh castShadow receiveShadow key={`${end}-${side}`} position={[end * (length / 2 - trim / 2), postHeight / 2, side * (depth / 2 - trim / 2)]} material={wood.upright}>
            <boxGeometry args={[trim, postHeight, trim]} />
          </mesh>
        );
      }))}
      {[-1, 1].map((side) => <mesh castShadow receiveShadow key={side} position={[0, support - inches(2), side * (depth / 2 - trim / 2)]} material={wood.metal}>
        <boxGeometry args={[length - trim * 2, inches(1.5), inches(1.2)]} />
      </mesh>)}
      {[-1, 1].map((end) => <mesh castShadow receiveShadow key={end} position={[end * (length / 2 - trim / 2), height - inches(7), 0]} material={wood.metal}>
        <boxGeometry args={[inches(1.2), inches(1.5), depth - trim * 2]} />
      </mesh>)}
      {mattress && mattressThickness !== undefined && <>
        <RoundedBox castShadow receiveShadow args={[mattress.dimensions.length, mattressThickness, mattress.dimensions.depth]} radius={inches(0.6)} smoothness={2} position={[0, support + mattressThickness / 2 - inches(0.75), 0]}>
          <meshPhysicalMaterial color="#e9e6df" roughness={0.95} sheen={0.2} />
        </RoundedBox>
        {[-1, 1].map((side) => <mesh key={side} position={[0, support + inches(0.45), side * (mattress.dimensions.depth / 2 - inches(0.12))]}>
          <boxGeometry args={[mattress.dimensions.length - inches(1), inches(0.35), inches(0.18)]} />
          <meshStandardMaterial color="#c9c3b9" roughness={0.95} />
        </mesh>)}
        <RoundedBox castShadow args={[inches(12), inches(2), Math.min(inches(22), mattress.dimensions.depth - inches(4))]} radius={inches(0.8)} smoothness={2} position={[mattress.dimensions.length / 2 - inches(8), support + mattressThickness - inches(1), 0]}>
          <meshStandardMaterial color="#f8f8f4" roughness={0.95} />
        </RoundedBox>
      </>}
    </group>
  );
}
