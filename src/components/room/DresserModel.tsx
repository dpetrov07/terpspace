import type { FurnitureDefinition } from "@/data/furniture";
import type { WoodMaterials } from "./FurnitureModel";
import { inches } from "@/data/units";

export function DresserModel({ item, wood }: { item: FurnitureDefinition; wood: WoodMaterials }) {
  const { length, depth, height } = item.dimensions;
  if (height === null) return null;
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, (height - inches(1)) / 2, -inches(0.25)]} material={wood.warm}>
        <boxGeometry args={[length, height - inches(1), depth - inches(0.5)]} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, height - inches(0.5), 0]} material={wood.light}>
        <boxGeometry args={[length, inches(1), depth]} />
      </mesh>
      <mesh position={[0, (height - inches(1)) / 2, depth / 2 - inches(0.47)]}>
        <boxGeometry args={[length - inches(0.75), height - inches(1.25), inches(0.06)]} />
        <meshStandardMaterial color="#76583d" roughness={0.95} />
      </mesh>
      {[0, 1, 2, 3].map((row) => <mesh castShadow receiveShadow key={row} position={[0, (height - inches(1)) * (row + 0.5) / 4, depth / 2 - inches(0.25)]} material={wood.light}>
        <boxGeometry args={[length - inches(1), (height - inches(1)) / 4 - inches(0.8), inches(0.5)]} />
      </mesh>)}
    </group>
  );
}
