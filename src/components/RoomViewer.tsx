"use client";

import { useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Plane, Vector3 } from "three";
import type { FurniturePlacement, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { RoomModel } from "./RoomModel";

export function RoomViewer({ room, showFurniture = true, selectedId, onSelect, onMove }: { room: Room; showFurniture?: boolean; selectedId: string | null; onSelect: (id: string | null) => void; onMove: (item: FurniturePlacement) => void }) {
  const bounds = roomBounds(room);
  const distance = Math.max(bounds.width, bounds.depth);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: string; dx: number; dz: number } | null>(null);
  const plane = useRef(new Plane(new Vector3(0, 1, 0), 0));
  const point = useRef(new Vector3());
  function down(event: ThreeEvent<PointerEvent>, item: FurniturePlacement) {
    event.stopPropagation();
    if (!event.ray.intersectPlane(plane.current, point.current)) return;
    drag.current = { id: item.id, dx: item.x - point.current.x, dz: item.z - point.current.z };
    onSelect(item.id);
    setDragging(true);
    (event.target as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture(event.pointerId);
  }
  function move(event: ThreeEvent<PointerEvent>, item: FurniturePlacement) {
    if (drag.current?.id !== item.id || !event.ray.intersectPlane(plane.current, point.current)) return;
    event.stopPropagation();
    onMove({ ...item, x: point.current.x + drag.current.dx, z: point.current.z + drag.current.dz });
  }
  function up(event: ThreeEvent<PointerEvent>) {
    if (!drag.current) return;
    event.stopPropagation();
    drag.current = null;
    setDragging(false);
    (event.target as unknown as { releasePointerCapture: (id: number) => void }).releasePointerCapture(event.pointerId);
  }
  return (
    <Canvas onPointerMissed={() => onSelect(null)} camera={{ position: [bounds.centerX + distance, distance * 0.8, bounds.centerZ + distance * 1.2], fov: 45, near: 0.025, far: 100 }}>
      <color attach="background" args={["#dfe3e5"]} />
      <ambientLight intensity={2} />
      <directionalLight position={[3, 6, 2]} intensity={2} />
      <RoomModel room={room} showFurniture={showFurniture} selectedId={selectedId} onFurnitureDown={down} onFurnitureMove={move} onFurnitureUp={up} />
      <OrbitControls enabled={!dragging} target={[bounds.centerX, room.height * 0.36, bounds.centerZ]} enablePan enableZoom minDistance={distance * 0.5} maxDistance={distance * 3} maxPolarAngle={Math.PI / 2 - 0.05} />
    </Canvas>
  );
}
