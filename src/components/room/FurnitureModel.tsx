import { MeshStandardMaterial } from "three";
import { furniture, type FurnitureId, type FurnitureDefinition } from "@/data/furniture";
import { isProductId, products } from "@/data/products";
import { TraditionalFurniture } from "./TraditionalFurniture";
import { BedModel } from "./BedModel";
import { DeskModel } from "./DeskModel";
import { DresserModel } from "./DresserModel";
import { FurnitureAsset, ProductModel } from "./ProductModel";

export type WoodMaterials = { light: MeshStandardMaterial; dresser: MeshStandardMaterial; warm: MeshStandardMaterial; upright: MeshStandardMaterial; metal: MeshStandardMaterial; fabric: MeshStandardMaterial };

export function FurnitureModel({ furnitureId, wood, lift = 0, color }: { furnitureId: FurnitureId; wood: WoodMaterials; lift?: number; color?: string }) {
  if (isProductId(furnitureId)) return <ProductModel product={products[furnitureId]} color={color} />;
  const item = furniture[furnitureId];
  if (item.buildingId === "traditional" || item.buildingId === "suite") return <TraditionalFurniture item={item} wood={wood} lift={lift} />;
  const adjusted = lift ? { ...item, measurements: { ...item.measurements, supportHeight: item.measurements.supportHeight + lift } } : item;
  const fallback = <ProceduralFurniture item={adjusted} wood={wood} />;
  if (!item.model) return fallback;
  return <FurnitureAsset src={`/university-models/${item.model}.glb`} lift={lift} oak={item.model === "dresser" ? wood.dresser : wood.light} fallback={fallback} />;
}

function ProceduralFurniture({ item, wood }: { item: FurnitureDefinition; wood: WoodMaterials }) {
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
