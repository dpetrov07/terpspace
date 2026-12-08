import type { FurniturePlacement, Room } from "@/data/room";
import { type ThreeEvent } from "@react-three/fiber";
import { furniture } from "@/data/furniture";
import { useTexture } from "@react-three/drei";
import { useMemo } from "react";
import { BoxGeometry, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2 } from "three";
import { inches } from "@/data/units";
import { RoomArchitecture } from "./room/RoomArchitecture";
import { FurnitureModel, type WoodMaterials } from "./room/FurnitureModel";

export function RoomModel({ room, showFurniture = true, wallMode = "adaptive", selectedId, invalidId = null, onFurnitureDown, onFurnitureMove, onFurnitureUp }: { room: Room; showFurniture?: boolean; wallMode?: "adaptive" | "transparent"; selectedId: string | null; invalidId?: string | null; onFurnitureDown: (event: ThreeEvent<PointerEvent>, item: FurniturePlacement) => void; onFurnitureMove: (event: ThreeEvent<PointerEvent>, item: FurniturePlacement) => void; onFurnitureUp: (event: ThreeEvent<PointerEvent>) => void }) {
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
      <RoomArchitecture room={room} wallMode={wallMode} surfaces={surfaces} />
      {showFurniture && room.defaultLayout.furniture.map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]} onPointerDown={(event) => onFurnitureDown(event, item)} onPointerMove={(event) => onFurnitureMove(event, item)} onPointerUp={onFurnitureUp} onPointerCancel={onFurnitureUp}>
          {selectedId === item.id && <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[furniture[item.furnitureId].dimensions.length + inches(2), furniture[item.furnitureId].dimensions.depth + inches(2)]} />
            <meshBasicMaterial color={invalidId === item.id ? "#e02d3e" : "#9c70db"} transparent opacity={invalidId === item.id ? 0.8 : 0.22} depthWrite={false} />
          </mesh>}
          <FurnitureModel furnitureId={item.furnitureId} wood={wood} />
          {selectedId === item.id && invalidId !== item.id && <lineSegments position={[0, (furniture[item.furnitureId].dimensions.height ?? inches(30)) / 2, 0]}>
            <edgesGeometry args={[new BoxGeometry(furniture[item.furnitureId].dimensions.length + inches(1), furniture[item.furnitureId].dimensions.height ?? inches(30), furniture[item.furnitureId].dimensions.depth + inches(1))]} />
            <lineBasicMaterial color="#9c70db" transparent opacity={0.7} depthTest={false} />
          </lineSegments>}
          {invalidId === item.id && <mesh position={[0, (furniture[item.furnitureId].dimensions.height ?? inches(30)) / 2, 0]}>
            <boxGeometry args={[furniture[item.furnitureId].dimensions.length + inches(1), furniture[item.furnitureId].dimensions.height ?? inches(30), furniture[item.furnitureId].dimensions.depth + inches(1)]} />
            <meshBasicMaterial color="#d91f32" wireframe depthTest={false} />
          </mesh>}
        </group>
      ))}
    </group>
  );
}
