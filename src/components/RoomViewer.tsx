"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Room } from "@/data/room";
import { RoomModel } from "./RoomModel";

export function RoomViewer({ room }: { room: Room }) {
  return (
    <Canvas camera={{ position: [220, 170, 260], fov: 45, near: 1, far: 1000 }}>
      <color attach="background" args={["#dfe3e5"]} />
      <ambientLight intensity={2} />
      <directionalLight position={[100, 200, 80]} intensity={2} />
      <RoomModel room={room} />
      <OrbitControls target={[0, 35, 0]} enablePan enableZoom minDistance={110} maxDistance={650} maxPolarAngle={Math.PI / 2 - 0.05} />
    </Canvas>
  );
}
