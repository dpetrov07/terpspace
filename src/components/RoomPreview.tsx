import { useEffect, useState } from "react";
import { loadRoom } from "@/data/rooms";
import type { Room } from "@/data/room";
import dynamic from "next/dynamic";

const RoomViewer = dynamic(() => import("./RoomViewer").then(module => module.RoomViewer), {
  ssr: false, loading: () => <span role="status">Loading 3D preview…</span>,
});

export function usePreview(id?: string) {
  const [room, setRoom] = useState<Room>();
  useEffect(() => {
    if (!id) return;
    let active = true;
    loadRoom(id).then(result => { if (active) setRoom(result.room); });
    return () => { active = false; };
  }, [id]);
  return room;
}

export function RoomPreview({ room }: { room?: Room }) {
  const [reset, setReset] = useState(0);
  return <section className="home-preview" aria-label="3D room preview">
    {room ? <RoomViewer room={room} resetViewKey={reset} /> : <span role="status">Loading room…</span>}
    {room && <button aria-label="Reset preview camera" title="Reset preview camera" onClick={() => setReset(reset + 1)}>↻</button>}
  </section>;
}
