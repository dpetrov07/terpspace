import { useEffect, useState } from "react";
import { loadRoom } from "@/data/rooms";
import type { Room } from "@/data/room";
import { RoomViewer } from "./RoomViewer";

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

export function RoomPreview({ room, label }: { room?: Room; label: string }) {
  const [reset, setReset] = useState(0);
  return <section className="home-preview" aria-label="3D room preview">
    {room ? <RoomViewer room={room} readOnly selectedId={null} onSelect={() => {}} onMove={() => {}} resetViewKey={reset} /> : <span role="status">Loading room…</span>}
    <div className="home-preview-badge">{label}</div>
    <button aria-label="Reset preview camera" title="Reset preview camera" onClick={() => setReset(reset + 1)}>↻</button>
  </section>;
}
