import type { FurniturePlacement, Room } from "@/data/room";
import { furniture } from "@/data/furniture";
import { Edges, Shadow } from "@react-three/drei";
import { useMaps } from "./room/maps";
import { memo, useContext, useEffect, useMemo, type Ref } from "react";
import { type Group, type Texture, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2 } from "three";
import { traditionalHalls } from "@/data/buildings/traditional";
import { suiteHalls } from "@/data/buildings/suite";
import { ContactShadow, institutionalTexture, mattressFinish, vinylFloor } from "./room/TraditionalSurfaces";
import { inches } from "@/data/units";
import { bedLift, entranceDoor } from "@/lib/furniture-placement";
import { DormDecor, type Decor } from "./room/DormDecor";
import { RoomArchitecture } from "./room/RoomArchitecture";
import { entrancePreset } from "./room/EntranceDoor";
import { FurnitureModel, type WoodMaterials } from "./room/FurnitureModel";
import { Graphics } from "./room/graphics";

const roomTextures = {
  oak: "honey-oak.webp", oakNormal: "oak-normal.webp", oakRough: "oak-rough.webp",
  plasterNormal: "white_plaster_02_nor_gl_1k.jpg", laminateColor: "umd-floor-diff.webp",
  laminateNormal: "umd-floor-normal.webp", laminateRough: "umd-floor-rough.webp", weave: "weave.svg",
};
type Surface = keyof typeof roomTextures;

function useSurfaces(high: boolean, low: boolean, vinyl: boolean, blocks: boolean) {
  const keys: Surface[] = ["oak", "weave"];
  if (!vinyl) keys.push("laminateColor");
  if (!low) {
    keys.push("oakNormal", "oakRough");
    if (!blocks) keys.push("plasterNormal");
    if (!vinyl) keys.push("laminateNormal", "laminateRough");
  }
  const paths = keys.map(key => {
    const filename = roomTextures[key];
    return "/textures/" + (high || key === "weave" ? filename : "small-" + filename.replace(".jpg", ".webp"));
  });
  const textures = useMaps(paths);
  return Object.fromEntries(keys.map((key, i) => [key, textures[i]])) as Record<Surface, Texture>;
}

function tiled(source: Texture, u: number, v: number, rotation: number, color = false) {
  const map = source.clone();
  if (color) map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(u, v);
  map.rotation = rotation;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const Architecture = memo(RoomArchitecture);
const Model = memo(FurnitureModel);

export function RoomModel({ room, items = room.defaultLayout.furniture, showFurniture, wallMode, decor, selectedId, invalid, models }: {
  room: Room; items?: FurniturePlacement[]; showFurniture: boolean; wallMode: "adaptive" | "transparent" | "inside" | "intro";
  decor?: Decor; selectedId?: string | null; invalid?: boolean; models?: Ref<Group>;
}) {
  const { tier } = useContext(Graphics);
  const high = tier === "High";
  const low = tier === "Low";
  const traditional = traditionalHalls[room.buildingId];
  const preset = traditional ?? suiteHalls[room.buildingId];
  const { oak, oakNormal, oakRough, plasterNormal, laminateColor, laminateNormal, laminateRough, weave } =
    useSurfaces(high, low, !!preset, !!preset?.blocks);
  const doorColor = entrancePreset(room.buildingId)?.color ?? "#ddc6b5";
  const entrance = entranceDoor(room);
  const entranceWall = room.walls.find((wall) => wall.id === entrance?.wallId);
  const floorRotation = entranceWall ? Math.atan2(entranceWall.end.z - entranceWall.start.z, entranceWall.end.x - entranceWall.start.x) : 0;
  const { wood, surfaces, maps } = useMemo(() => {
    const veneer = (u: number, v: number, rotation = 0) => ({
      map: tiled(oak, u, v, rotation, true),
      normalMap: low ? null : tiled(oakNormal, u, v, rotation),
      normalScale: new Vector2(.42, .42),
      roughnessMap: low ? null : tiled(oakRough, u, v, rotation),
      roughness: .98,
      clearcoat: .16,
      clearcoatRoughness: .34,
    });
    // The university GLBs use 37 × 20 inches per UV unit, with U along each board.
    const grain = veneer(inches(37) / 1.38, inches(20) / .92);
    const oakFinish = preset ? {
      ...grain, color: "#e3efff", normalScale: new Vector2(.72, .72),
      roughness: .91, clearcoat: .08, clearcoatRoughness: .43,
    } : grain;
    const wood: WoodMaterials = {
      light: new MeshPhysicalMaterial(oakFinish),
      dresser: new MeshPhysicalMaterial({ ...grain, vertexColors: true }),
      warm: new MeshPhysicalMaterial({ ...oakFinish, color: preset ? "#cbd3de" : "#f4e7dc", roughness: preset ? 1 : 1.08 }),
      upright: new MeshPhysicalMaterial(preset
        ? { ...veneer(inches(20) / .92, inches(37) / 1.38, Math.PI / 2), color: "#dbe6f4", normalScale: oakFinish.normalScale, clearcoat: .06 }
        : veneer(.72, .55, Math.PI / 2)),
      fabric: new MeshPhysicalMaterial({
        color: "#293952", roughness: .96, sheen: .32, sheenColor: "#758198",
        map: tiled(weave, preset ? 14 : 6, preset ? 14 : 6, 0, true),
        ...(preset && !low && mattressFinish()),
      }),
      metal: new MeshStandardMaterial({ color: "#353734", metalness: .58, roughness: .57 }),
    };
    const wallMap = preset?.blocks ? institutionalTexture(true) : undefined;
    const paint = {
      color: preset?.wall ?? "#f1eee7", roughness: preset ? .82 : .96,
      ...(wallMap ? { map: wallMap, bumpMap: low ? null : wallMap, bumpScale: .004 }
        : { normalMap: low ? null : tiled(plasterNormal, 1, 1, 0), normalScale: new Vector2(.12, .12) }),
    };
    // Slab UVs are in metres. One tile contains 16 staggered 19 cm planks.
    const floorMap = (map: Texture, color = false) => tiled(map, 1 / 3.04, 1 / 4.2, floorRotation, color);
    const surfaces = {
      opaqueWall: new MeshStandardMaterial(paint),
      transparentWall: new MeshStandardMaterial({ ...paint, transparent: true, opacity: .24, depthWrite: false }),
      floor: preset ? vinylFloor(preset.tile) : new MeshStandardMaterial({
        map: floorMap(laminateColor, true), normalMap: low ? null : floorMap(laminateNormal), normalScale: new Vector2(.42, .42),
        roughnessMap: low ? null : floorMap(laminateRough), roughness: 1,
      }),
      door: new MeshPhysicalMaterial({
        ...veneer(1.5, 1.1, Math.PI / 2), color: doorColor,
        ...(traditional
          ? { normalScale: new Vector2(.16, .16), roughness: .64, clearcoat: .12, clearcoatRoughness: .4 }
          : { clearcoat: .08 }),
      }),
    };
    if (!high) {
      for (const material of Object.values({ ...wood, ...surfaces })) {
        if (material instanceof MeshPhysicalMaterial) {
          material.clearcoat = 0;
          material.sheen = 0;
        }
      }
    }
    const maps = new Set(Object.values({ ...wood, ...surfaces }).flatMap(m => [m.map, m.normalMap, m.roughnessMap, m.bumpMap]));
    return { wood, surfaces, maps };
  }, [oak, oakNormal, oakRough, plasterNormal, laminateColor, laminateNormal, laminateRough, weave, floorRotation, preset, traditional, doorColor, high, low]);
  useEffect(() => () => {
    maps.forEach(map => map?.dispose());
    Object.values({ ...wood, ...surfaces }).forEach(material => material.dispose());
  }, [wood, surfaces, maps]);
  return (
    <group>
      <Architecture room={room} wallMode={wallMode} surfaces={surfaces} />
      {showFurniture && decor && !preset && <DormDecor weave={weave} {...decor} room={room} items={items} inside={wallMode === "inside" || wallMode === "intro"} />}
      <group ref={models}>
        {showFurniture && items.map(item => {
          const def = furniture[item.furnitureId];
          const { length, depth, height } = def.dimensions;
          const rug = def.category === "rug";
          const h = height ?? inches(30);
          const color = invalid ? "#d91f32" : "#7447c8";
          return <group key={item.id} position={[item.x, rug ? .001 : item.elevation ?? 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]} userData={{ itemId: item.id }}>
            {!rug && !item.elevation && (preset ? <ContactShadow width={length} depth={depth} />
              : <Shadow raycast={() => null} position={[0,.002,0]} scale={[length * 1.64, depth * 1.64, 1]} opacity={.36} colorStop={.32} />)}
            <Model furnitureId={item.furnitureId} wood={wood} lift={bedLift(item)} color={item.color} />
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
