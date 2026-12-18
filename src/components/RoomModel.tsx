import type { FurniturePlacement, Room } from "@/data/room";
import { furniture } from "@/data/furniture";
import { Edges, Shadow, useTexture } from "@react-three/drei";
import { memo, useMemo, type Ref } from "react";
import { type Group, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2 } from "three";
import { inches } from "@/data/units";
import { DormDecor, type Decor } from "./room/DormDecor";
import { RoomArchitecture } from "./room/RoomArchitecture";
import { FurnitureModel, type WoodMaterials } from "./room/FurnitureModel";

const Architecture = memo(RoomArchitecture);
const Model = memo(FurnitureModel);

export function RoomModel({ room, items = room.defaultLayout.furniture, showFurniture, wallMode, decor, selectedId, invalid, models }: {
  room: Room; items?: FurniturePlacement[]; showFurniture: boolean; wallMode: "adaptive" | "transparent" | "inside";
  decor?: Decor; selectedId?: string | null; invalid?: boolean; models?: Ref<Group>;
}) {
  const oak = useTexture("/textures/oak-veneer-03.jpg");
  const [plasterNormal, laminateColor, laminateNormal] = useTexture([
    "/textures/white_plaster_02_nor_gl_1k.jpg",
    "/textures/laminate_floor_03_diff_1k.jpg",
    "/textures/laminate_floor_03_nor_gl_1k.jpg",
  ]);
  const entrance = room.openings.find((opening) => opening.id === "door") ?? room.openings.find((opening) => opening.kind === "door");
  const entranceWall = room.walls.find((wall) => wall.id === entrance?.wallId);
  const floorRotation = entranceWall ? Math.atan2(entranceWall.end.z - entranceWall.start.z, entranceWall.end.x - entranceWall.start.x) : 0;
  const wood = useMemo<WoodMaterials>(() => {
    const horizontal = oak.clone();
    horizontal.colorSpace = SRGBColorSpace;
    horizontal.wrapS = horizontal.wrapT = RepeatWrapping;
    horizontal.repeat.set(2, 1);
    horizontal.needsUpdate = true;
    const vertical = horizontal.clone();
    vertical.rotation = Math.PI / 2;
    vertical.needsUpdate = true;
    return {
      light: new MeshStandardMaterial({ map: horizontal, color: "#dfba91", roughness: 0.76 }),
      warm: new MeshStandardMaterial({ map: horizontal, color: "#d8ad7d", roughness: 0.82 }),
      upright: new MeshStandardMaterial({ map: vertical, color: "#dfb78b", roughness: 0.8 }),
      metal: new MeshStandardMaterial({ color: "#353734", metalness: 0.58, roughness: 0.57 }),
    };
  }, [oak]);
  const surfaces = useMemo(() => {
    const doorGrain = oak.clone();
    doorGrain.colorSpace = SRGBColorSpace;
    doorGrain.wrapS = doorGrain.wrapT = RepeatWrapping;
    doorGrain.rotation = Math.PI / 2;
    doorGrain.needsUpdate = true;
    const wallNormal = plasterNormal.clone();
    wallNormal.wrapS = wallNormal.wrapT = RepeatWrapping;
    wallNormal.needsUpdate = true;
    const floorColor = laminateColor.clone();
    floorColor.colorSpace = SRGBColorSpace;
    floorColor.wrapS = floorColor.wrapT = RepeatWrapping;
    floorColor.repeat.set(1 / 2.1, 1 / 2.1);
    floorColor.rotation = floorRotation;
    floorColor.anisotropy = 4;
    floorColor.needsUpdate = true;
    const floorNormal = laminateNormal.clone();
    floorNormal.wrapS = floorNormal.wrapT = RepeatWrapping;
    floorNormal.repeat.copy(floorColor.repeat);
    floorNormal.rotation = floorRotation;
    floorNormal.needsUpdate = true;
    const paint = { color: "#f1eee7", roughness: 0.96, normalMap: wallNormal, normalScale: new Vector2(0.12, 0.12) };
    return {
      opaqueWall: new MeshStandardMaterial(paint),
      transparentWall: new MeshStandardMaterial({ ...paint, transparent: true, opacity: 0.24, depthWrite: false }),
      floor: new MeshStandardMaterial({ map: floorColor, normalMap: floorNormal, normalScale: new Vector2(0.15, 0.15), color: "#7eaae6", roughness: 0.88 }),
      door: new MeshStandardMaterial({ map: doorGrain, color: "#d3c3ac", roughness: 0.82, transparent: true, opacity: 0.84, depthWrite: false }),
    };
  }, [oak, plasterNormal, laminateColor, laminateNormal, floorRotation]);
  return (
    <group>
      <Architecture room={room} wallMode={wallMode} surfaces={surfaces} />
      {showFurniture && decor && <DormDecor {...decor} room={room} items={items} inside={wallMode === "inside"} />}
      <group ref={models}>
        {showFurniture && items.map(item => {
          const { length, depth, height } = furniture[item.furnitureId].dimensions;
          const h = height ?? inches(30);
          const color = invalid ? "#d91f32" : "#7447c8";
          return <group key={item.id} position={[item.x, item.elevation ?? 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]} userData={{ itemId: item.id }}>
            {!item.elevation && <Shadow raycast={() => null} position={[0,.002,0]} scale={[length * 1.64, depth * 1.64, 1]} opacity={.4} colorStop={.35} />}
            <Model furnitureId={item.furnitureId} wood={wood} />
            {models && <mesh position={[0, h / 2, 0]} visible={false} userData={{ hitArea: true }}>
              <boxGeometry args={[length + inches(3), h + inches(1), depth + inches(3)]} />
            </mesh>}
            {selectedId === item.id && <mesh position={[0, h / 2, 0]} renderOrder={9} raycast={() => null}>
              <boxGeometry args={[length + 0.012, h + 0.012, depth + 0.012]} />
              <meshBasicMaterial color={color} transparent opacity={invalid ? 0.27 : 0.055} depthWrite={false} depthTest={false} />
              <Edges color={color} transparent opacity={invalid ? 1 : 0.85} depthTest={false} depthWrite={false} renderOrder={10} raycast={() => null} />
            </mesh>}
          </group>;
        })}
      </group>
    </group>
  );
}
