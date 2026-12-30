import { useEffect, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { furniture } from "@/data/furniture";
import { clearMaps } from "./room/maps";
import type { Room } from "@/data/room";
import { loadRoom } from "@/data/rooms";
import { RoomViewer } from "./RoomViewer";
import type { WalkOptions } from "./room/FirstPerson";

export default function HomeRoom({ id, reset, onReady, ...tour }: WalkOptions & {
  id: string; reset: number; onReady: () => void;
}) {
  const [room, setRoom] = useState<Room>();
  const [error, setError] = useState<Error>();
  useEffect(() => {
    let active = true;
    const assets = new Set<string>();
    loadRoom(id).then(result => {
      if (!active) return;
      for (const item of result.room.defaultLayout.furniture) {
        const model = furniture[item.furnitureId].model;
        if (typeof model === "string") assets.add(`/university-models/${model}.glb`);
      }
      assets.forEach(src => useGLTF.preload(src, false));
      setRoom(result.room);
    }, error => {
      if (active) setError(error);
    });
    return () => {
      active = false;
      if (!assets.size) return;
      assets.forEach(src => useGLTF.clear(src));
      clearMaps();
    };
  }, [id]);
  if (error) throw error;
  if (!room) return null;
  return <RoomViewer onReady={onReady} room={room} tour={tour} evening decorated view="walk" resetViewKey={reset} />;
}
