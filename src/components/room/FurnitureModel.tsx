import { RoundedBox, useTexture } from "@react-three/drei";
import { MeshStandardMaterial } from "three";
import { furniture, type FurnitureId, type FurnitureDefinition } from "@/data/furniture";
import { isProductId, products } from "@/data/products";
import { BedModel, BunkBedModel } from "./BedModels";
import { DeskModel } from "./DeskModel";
import { DresserModel } from "./DresserModel";
import { inches } from "@/data/units";
import { FurnitureAsset, ProductModel } from "./ProductModel";

export type WoodMaterials = { light: MeshStandardMaterial; dresser: MeshStandardMaterial; warm: MeshStandardMaterial; upright: MeshStandardMaterial; metal: MeshStandardMaterial };

export function FurnitureModel({ furnitureId, wood, lift = 0, color }: { furnitureId: FurnitureId; wood: WoodMaterials; lift?: number; color?: string }) {
  if (isProductId(furnitureId)) return <ProductModel product={products[furnitureId]} color={color} />;
  const item = furniture[furnitureId];
  if (item.category === "bedding" || item.category === "wall-art" || item.category === "rug") return <Accessory item={item} color={color} />;
  const adjusted = lift ? { ...item, measurements: { ...item.measurements, supportHeight: item.measurements.supportHeight + lift } } : item;
  const fallback = <ProceduralFurniture item={adjusted} wood={wood} />;
  if (!item.model) return fallback;
  return <FurnitureAsset src={`/university-models/${item.model}.glb`} lift={lift} oak={item.model === "dresser" ? wood.dresser : wood.light} fallback={fallback} />;
}

function ProceduralFurniture({ item, wood }: { item: FurnitureDefinition; wood: WoodMaterials }) {
  if (item.category === "bunk-bed") return <BunkBedModel item={item} wood={wood} />;
  if (item.category === "bed" && item.measurements.supportHeight !== undefined) return <BedModel item={item} wood={wood} />;
  if (item.category === "desk" && item.measurements.worktopHeight !== undefined && item.measurements.hutchHeight !== undefined && item.measurements.hutchDepth !== undefined) return <DeskModel item={item} wood={wood} />;
  if (item.category === "dresser") return <DresserModel item={item} wood={wood} />;
  const { length, depth, height } = item.dimensions;
  if (height === null) {
    return (
      <mesh castShadow receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[length, depth]} />
        <meshStandardMaterial color="#ddd9cd" />
      </mesh>
    );
  }
  return (
    <mesh castShadow receiveShadow position={[0, height / 2, 0]} material={wood.warm}>
      <boxGeometry args={[length, height, depth]} />

    </mesh>
  );
}

function Accessory({ item, color }: { item: FurnitureDefinition; color?: string }) {
  const { length, depth, height } = item.dimensions;
  const [knit, poster, print] = useTexture(["/textures/weave.svg", "/textures/sunset.svg", "/textures/hills.svg"]);
  const h = height!;
  if (item.category === "wall-art") {
    const border = item.id === "poster" ? .003 : inches(.65);
    return <group position={[0, h / 2, 0]}>
      <mesh castShadow><boxGeometry args={[length, h, depth]} /><meshStandardMaterial color="#584639" /></mesh>
      <mesh position={[0, 0, depth / 2 + .0005]}>
        <planeGeometry args={[length - border * 2, h - border * 2]} />
        {item.id === "mirror" ? <meshStandardMaterial color="#cee1ea" metalness={.45} roughness={.15} /> :
          <meshBasicMaterial map={item.id === "poster" ? poster : print} toneMapped={false} />}
      </mesh>
    </group>;
  }
  const fabric = color ?? (item.id === "sheet" ? "#f2ede2" : item.id === "comforter" ? "#98a88a" : "#c27a66");
  return <group position={[0,h / 2,0]}>
    <RoundedBox args={[length,h,depth]} radius={h * .48} smoothness={3} castShadow receiveShadow>
      <meshStandardMaterial color={fabric} bumpMap={knit} bumpScale={.0015} roughness={.98} />
    </RoundedBox>
    {item.id === "comforter" && [-3,-2,-1,0,1,2,3].map(i => <mesh key={i} position={[i * length / 8,h / 2,.0]}>
      <boxGeometry args={[.004,.001,depth - h]} /><meshStandardMaterial color={fabric} transparent opacity={.35} />
    </mesh>)}
  </group>;
}
