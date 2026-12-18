import { useEffect, useState } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import type { Room } from "@/data/room";
import { loadRoom } from "@/data/rooms";
import { roomTextures } from "./RoomModel";
import { RoomViewer, type View } from "./RoomViewer";
import type { WalkOptions } from "./room/FirstPerson";

const assets = ["bed", "chair", "desk", "dresser"].map(name => `/university-models/${name}.glb`);
assets.forEach(src => useGLTF.preload(src, false));
useTexture.preload("/textures/quad.webp");
useTexture.preload(roomTextures);

export default function HomeRoom({ id, view, reset, evening, ...tour }: WalkOptions & {
  id: string; view: View; reset: number; evening: boolean;
}) {
  const [room, setRoom] = useState<Room>();
  const [error, setError] = useState<Error>();
  useEffect(() => {
    loadRoom(id).then(result => setRoom(result.room), setError);
  }, [id]);
  if (error) throw error;
  if (!room) return null;
  return <RoomViewer room={room} tour={tour} evening={evening} decorated view={view} resetViewKey={reset} />;
}
