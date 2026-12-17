"use client";

import { useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Plane, Vector3 } from "three";
import type { FurniturePlacement, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { RoomModel } from "./RoomModel";
import { Daylight, FitCamera } from "./room/RoomCamera";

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
      <FitCamera fitOnResize={readOnly} room={room} view={view} resetKey={resetViewKey} padding={readOnly ? 1.13 : 1.05} />
      {!readOnly && <color attach="background" args={["#dce4e7"]} />}
      <ambientLight intensity={0.48} />
      <hemisphereLight args={["#f6f8ff", "#7b8586", 0.85]} />
      <Daylight room={room} />
      <RoomModel room={room} showFurniture={showFurniture} wallMode={wallMode} selectedId={selectedId} invalidId={invalidId} onFurnitureDown={down} onFurnitureMove={move} onFurnitureUp={up} />
      <OrbitControls key={`${room.id}-${view}-${resetViewKey}`} enabled={!dragging} target={[bounds.centerX, room.height * 0.4, bounds.centerZ]} enablePan enableZoom minDistance={Math.max(distance * 0.35, 1)} maxDistance={distance * 4} minPolarAngle={0} maxPolarAngle={view === "top" ? 0 : Math.PI / 2 - 0.05} />
    </Canvas>
  );
}
