"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { RoomModel } from "./RoomModel";

export function RoomViewer({ room, showFurniture = true }: { room: Room; showFurniture?: boolean }) {
  const bounds = roomBounds(room);
  const distance = Math.max(bounds.width, bounds.depth);
  return (
    <Canvas camera={{ position: [bounds.centerX + distance, distance * 0.8, bounds.centerZ + distance * 1.2], fov: 45, near: 0.025, far: 100 }}>
      <color attach="background" args={["#dfe3e5"]} />
      <ambientLight intensity={2} />
      <directionalLight position={[3, 6, 2]} intensity={2} />
      <RoomModel room={room} showFurniture={showFurniture} />
      <OrbitControls target={[bounds.centerX, room.height * 0.36, bounds.centerZ]} enablePan enableZoom minDistance={distance * 0.5} maxDistance={distance * 3} maxPolarAngle={Math.PI / 2 - 0.05} />
    </Canvas>
  );
}
