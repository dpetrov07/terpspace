"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DirectionalLight, PerspectiveCamera, Plane, Vector3 } from "three";
import type { FurniturePlacement, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { RoomModel } from "./RoomModel";

function entranceOutward(room: Room) {
  const entry = room.openings.find((opening) => opening.id === "door")!;
  const wall = room.walls.find((wall) => wall.id === entry.wallId)!;
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  return new Vector3(dz / length, 0, -dx / length);
}

function FitCamera({ room, view, resetKey, padding }: { room: Room; view: "perspective" | "top"; resetKey: number; padding: number }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const bounds = roomBounds(room);
    const target = new Vector3(bounds.centerX, room.height * 0.4, bounds.centerZ);
    const outward = entranceOutward(room);
    const direction = view === "top" ? new Vector3(0, 1, 0) : outward.clone().add(new Vector3(0, 0.65, 0)).normalize();
    camera.up.set(0, 1, 0);
    camera.zoom = 1;
    camera.position.copy(target).add(direction);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const halfVertical = Math.tan(camera.fov * Math.PI / 360);
    const halfHorizontal = halfVertical * size.width / size.height;
    let distance = 0;
    for (const x of [-bounds.width / 2, bounds.width / 2]) for (const z of [-bounds.depth / 2, bounds.depth / 2]) for (const y of [0, room.height]) {
      const corner = new Vector3(x, y - target.y, z);
      distance = Math.max(distance, Math.abs(corner.dot(right)) / halfHorizontal + corner.dot(direction), Math.abs(corner.dot(up)) / halfVertical + corner.dot(direction));
    }
    camera.position.copy(target).addScaledVector(direction, distance * padding);
    camera.updateProjectionMatrix();
  }, [camera, room.id, size.width, size.height, view, resetKey, padding]);
  return null;
}

function Daylight({ room }: { room: Room }) {
  const { scene } = useThree();
  const light = useRef<DirectionalLight>(null);
  const bounds = roomBounds(room);
  const span = Math.max(bounds.width, bounds.depth);
  const outward = entranceOutward(room);
  const side = new Vector3(outward.z, 0, -outward.x);
  useEffect(() => {
    if (!light.current) return;
    const target = light.current.target;
    target.position.set(bounds.centerX, 0, bounds.centerZ);
    scene.add(target);
    return () => { scene.remove(target); };
  }, [scene, room.id, bounds.centerX, bounds.centerZ]);
  return <directionalLight ref={light} position={[bounds.centerX + (side.x - outward.x) * span, room.height * 3, bounds.centerZ + (side.z - outward.z) * span]} color="#fff4df" intensity={2.25} castShadow shadow-mapSize={[1024, 1024]} shadow-radius={4} shadow-bias={-0.0002} shadow-normalBias={0.01} shadow-camera-left={-span * 1.5} shadow-camera-right={span * 1.5} shadow-camera-top={span * 1.5} shadow-camera-bottom={-span * 1.5} shadow-camera-near={0.1} shadow-camera-far={span * 8} />;
}

export function RoomViewer({ room, showFurniture = true, wallMode = "adaptive", selectedId, invalidId = null, onSelect, onMove, readOnly = false, view = "perspective", resetViewKey = 0 }: { room: Room; showFurniture?: boolean; wallMode?: "adaptive" | "transparent"; selectedId: string | null; invalidId?: string | null; onSelect: (id: string | null) => void; onMove: (item: FurniturePlacement) => boolean | void; readOnly?: boolean; view?: "perspective" | "top"; resetViewKey?: number }) {
  const bounds = roomBounds(room);
  const distance = Math.max(bounds.width, bounds.depth);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: string; dx: number; dz: number; lastX: number; lastZ: number } | null>(null);
  const plane = useRef(new Plane(new Vector3(0, 1, 0), 0));
  const point = useRef(new Vector3());
  function down(event: ThreeEvent<PointerEvent>, item: FurniturePlacement) {
    if (readOnly) return;
    event.stopPropagation();
    if (invalidId && invalidId !== item.id) return;
    if (!event.ray.intersectPlane(plane.current, point.current)) return;
    drag.current = { id: item.id, dx: item.x - point.current.x, dz: item.z - point.current.z, lastX: item.x, lastZ: item.z };
    onSelect(item.id);
    setDragging(true);
    (event.target as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture(event.pointerId);
  }
  function move(event: ThreeEvent<PointerEvent>, item: FurniturePlacement) {
    if (drag.current?.id !== item.id || !event.ray.intersectPlane(plane.current, point.current)) return;
    event.stopPropagation();
    const x = point.current.x + drag.current.dx, z = point.current.z + drag.current.dz;
    if (onMove({ ...item, x, z }) === false) {
      drag.current.dx = drag.current.lastX - point.current.x;
      drag.current.dz = drag.current.lastZ - point.current.z;
    } else {
      drag.current.lastX = x;
      drag.current.lastZ = z;
    }
  }
  function up(event: ThreeEvent<PointerEvent>) {
    if (!drag.current) return;
    event.stopPropagation();
    drag.current = null;
    setDragging(false);
    const target = event.target as unknown as { hasPointerCapture: (id: number) => boolean; releasePointerCapture: (id: number) => void };
    if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
  }
  return (
    <Canvas shadows="percentage" style={{ touchAction: "none", cursor: dragging ? "grabbing" : "grab" }} onPointerMissed={() => { if (!readOnly && !invalidId) onSelect(null); }} camera={{ fov: 45, near: 0.025, far: 100 }}>
      <FitCamera room={room} view={view} resetKey={resetViewKey} padding={readOnly ? 1.13 : 1.05} />
      <color attach="background" args={["#dce4e7"]} />
      <ambientLight intensity={0.48} />
      <hemisphereLight args={["#f6f8ff", "#7b8586", 0.85]} />
      <Daylight room={room} />
      <RoomModel room={room} showFurniture={showFurniture} wallMode={wallMode} selectedId={selectedId} invalidId={invalidId} onFurnitureDown={down} onFurnitureMove={move} onFurnitureUp={up} />
      <OrbitControls key={`${room.id}-${view}-${resetViewKey}`} enabled={!dragging} target={[bounds.centerX, room.height * 0.4, bounds.centerZ]} enablePan enableZoom minDistance={Math.max(distance * 0.35, 1)} maxDistance={distance * 4} minPolarAngle={0} maxPolarAngle={view === "top" ? 0 : Math.PI / 2 - 0.05} />
    </Canvas>
  );
}
