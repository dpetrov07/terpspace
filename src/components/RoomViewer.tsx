"use client";

import { Suspense, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr, OrbitControls } from "@react-three/drei";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { FirstPerson, type WalkOptions } from "./room/FirstPerson";
import { Interior } from "./room/Interior";
import { RoomModel } from "./RoomModel";
import { FitCamera } from "./room/RoomCamera";
import { FurnitureInteraction, type Editing } from "./room/FurnitureInteraction";

export type View = "perspective" | "top" | "walk";

type Props = {
  room: Room;
  showFurniture?: boolean;
  wallMode?: "adaptive" | "transparent";
  editing?: Editing;
  view?: View;
  tour?: WalkOptions;
  evening?: boolean;
  decorated?: boolean;
  resetViewKey?: number;
};

export function RoomViewer({ room, showFurniture = true, wallMode = "adaptive", editing, view = "perspective", resetViewKey = 0, tour, evening = false, decorated = false }: Props) {
  const bounds = roomBounds(room);
  const distance = Math.max(bounds.width, bounds.depth);
  const toolbar = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLOutputElement>(null);
  const snap = editing?.snap;
  const active = showFurniture && editing?.active;
  const scene = { room, showFurniture, wallMode, decor: decorated ? { home: !!tour, evening } : undefined };
  const walking = view === "walk";
  return <>
    <Canvas shadows="percentage" performance={{ min: .75, debounce: 500 }} frameloop="demand" dpr={[1, 1.5]}
      style={{ touchAction: "none", cursor: "grab" }} camera={{ fov: 45, near: 0.025, far: 100 }}>
      <Suspense fallback={null}>
        {walking ? <>
          <FirstPerson key={`${room.id}-${resetViewKey}`} room={room} showFurniture={showFurniture} tour={tour} />
          <RoomModel {...scene} wallMode="inside" />
        </> : <>
          <FitCamera fitOnResize={!editing} room={room} view={view} resetKey={resetViewKey} padding={editing ? 1.05 : 1.13} />
          {editing ? <FurnitureInteraction {...scene} editing={editing} toolbar={toolbar} status={status} /> : <RoomModel {...scene} />}
          <OrbitControls makeDefault key={`${room.id}-${view}-${resetViewKey}`} target={[bounds.centerX, room.height * 0.4, bounds.centerZ]} enablePan enableZoom minDistance={Math.max(distance * 0.35, 1)} maxDistance={distance * 4} minPolarAngle={0} maxPolarAngle={view === "top" ? 0 : Math.PI / 2 - 0.05} />
        </>}
        <AdaptiveDpr />
        <Interior room={room} evening={evening} showFurniture={showFurniture} decorated={decorated} inside={walking} />
      </Suspense>
    </Canvas>
    {editing && !walking && <>
      <div className="edit-tools" role="group" aria-label="Editing controls">
        <button title="Undo (Ctrl/⌘ Z)" aria-label="Undo" disabled={!editing.canUndo} onClick={editing.undo}>↶</button>
        <button title="Redo (Ctrl/⌘ Shift Z)" aria-label="Redo" disabled={!editing.canRedo} onClick={editing.redo}>↷</button>
        <button title="Toggle snapping (hold Alt to bypass)" aria-pressed={snap} onClick={() => editing.setSnap(!snap)}>Snap {snap ? "on" : "off"}</button>
      </div>
      <output ref={status} className="placement-status" />
      <div ref={toolbar} className="item-tools" hidden={!active} role="group" aria-label="Selected furniture">
        <button data-handle="move" title="Drag to move or use arrow keys" aria-label="Drag to move">
          <svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4"/></svg>
        </button>
        <button data-handle="rotate" title="Drag around the item to rotate or click for 15°" aria-label="Rotate" onClick={e => { if (!e.detail) editing.rotate(-15); }}>
          <svg viewBox="0 0 24 24"><path d="M21 10a9 9 0 1 1-3-5l3 3m0-6v6h-6"/></svg>
        </button>
        <button title="Turn clockwise (R) or counterclockwise (Shift R)" onClick={e => editing.rotate(e.shiftKey ? 90 : -90, snap && !e.altKey)}>90°</button>
        <button title="Duplicate (Ctrl/⌘ D)" aria-label="Duplicate" onClick={editing.duplicate}>
          <svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg>
        </button>
        <button title="Remove (Delete)" aria-label="Remove" onClick={editing.removeFurniture}>
          <svg viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>
        </button>
      </div>
    </>}
  </>;
}
