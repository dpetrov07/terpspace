import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";
import { loadRoom } from "@/data/rooms";
import type { Room } from "@/data/room";
import type { RoomViewer as Viewer } from "./RoomViewer";
import type { ComponentProps } from "react";

export function RoomViewer(props: ComponentProps<typeof Viewer>) {
  const [Scene, setScene] = useState<typeof Viewer>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (failed) {
      track("load_failure", { stage: typeof WebGL2RenderingContext === "undefined" ? "webgl" : "viewer", hall: props.room.buildingId });
      return;
    }
    if (Scene) return;
    if (typeof WebGL2RenderingContext === "undefined") {
      setFailed(true);
      return;
    }
    let active = true;
    const timeout = setTimeout(() => setFailed(true), 15000);
    import("./RoomViewer").then(module => {
      if (active) setScene(() => module.RoomViewer);
    }, () => { if (active) setFailed(true); });
    return () => { active = false; clearTimeout(timeout); };
  }, [failed, Scene]);
  if (failed) return <div className="viewer-error" role="alert">
    <strong>3D view unavailable</strong>
    <span>Check your connection and WebGL 2 support.</span>
    <button onClick={() => { track("retry", { stage: "viewer" }); setFailed(false); }}>Retry 3D view</button>
  </div>;
  return Scene ? <Scene {...props} /> : <span role="status">Loading 3D view…</span>;
}

export function usePreview(id: string | undefined, attempt: number) {
  const [failed, setFailed] = useState(false);
  const [room, setRoom] = useState<Room>();
  useEffect(() => {
    setFailed(false);
    if (!id) return;
    let active = true;
    loadRoom(id).then(result => {
      if (active) setRoom(result.room);
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, attempt]);
  return { room, failed };
}

export function RoomPreview({ room, retry }: { room?: Room; retry?: () => void }) {
  const [reset, setReset] = useState(0);
  return <section className="home-preview" aria-label="3D room preview">
    {retry ? <div className="viewer-error" role="alert">
      <strong>Could not load room information</strong>
      <span>Check your connection and try again.</span>
      <button onClick={retry}>Retry room</button>
    </div> : room ? <RoomViewer key={room.id} room={room} resetViewKey={reset} /> : <span role="status">Loading room…</span>}
    {room && <button aria-label="Reset preview camera" title="Reset preview camera" onClick={() => { track("camera", { mode: "preview_reset", hall: room.buildingId }); setReset(reset + 1); }}>↻</button>}
  </section>;
}
