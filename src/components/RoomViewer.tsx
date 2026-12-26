"use client";

import { track } from "@/lib/analytics";
import { Component, Suspense, useEffect, useMemo, useRef, useState, type Ref } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import type { FurniturePlacement, Room } from "@/data/room";
import { beddingColors, bedLevels, traditionalBedLevels, furniture, type FurnitureId } from "@/data/furniture";
import { canPlaceFurniture, counterSurfaces, cubbies, fitSurface, isBedding, surface } from "@/lib/furniture-placement";
import { inches } from "@/data/units";
import { isStall, roomBounds } from "@/data/room-geometry";
import { BathroomStall } from "./room/BathroomStall";
import { FirstPerson, type WalkOptions } from "./room/FirstPerson";
import { Interior } from "./room/Interior";
import { FurnitureThumbnail } from "./FurnitureThumbnail";
import { RoomModel } from "./RoomModel";
import { FitCamera } from "./room/RoomCamera";
import { FurnitureInteraction, type Editing } from "./room/FurnitureInteraction";

import { clearMaps } from "./room/maps";
import { Graphics, initialTier, preference, usePaused, type Quality, type Tier } from "./room/graphics";

export type View = "perspective" | "top" | "walk";

type Props = {
  room: Room;
  quality?: Quality;
  onReady?: () => void;
  onAvailabilityChange?: (available: boolean) => void;
  showFurniture?: boolean;
  wallMode?: "adaptive" | "transparent";
  editing?: Editing;
  view?: View;
  tour?: WalkOptions;
  evening?: boolean;
  decorated?: boolean;
  resetViewKey?: number;
};

export class RoomViewer extends Component<Props> {
  state = { failed: false };
  fail = () => this.setState({ failed: true });
  private webglFailure?: string;
  componentDidCatch() { clearMaps(); }
  componentDidUpdate(_: Props, previous: { failed: boolean }) {
    if (this.state.failed && !previous.failed) {
      track("load_failure", { stage: this.webglFailure ? "webgl" : "viewer", reason: this.webglFailure, hall: this.props.room.buildingId });
      this.webglFailure = undefined;
    }
  }
  static getDerivedStateFromError() { return { failed: true }; }

  watchCanvas = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const fail = (issue: Event) => {
      this.webglFailure = issue.type;
      if (this.props.tour) track("load_failure", { stage: "webgl", reason: issue.type });
      this.fail();
    };
    canvas.addEventListener("webglcontextcreationerror", fail);
    canvas.addEventListener("webglcontextlost", fail);
    return () => {
      canvas.removeEventListener("webglcontextcreationerror", fail);
      canvas.removeEventListener("webglcontextlost", fail);
    };
  };

  render() {
    if (!this.state.failed && typeof WebGL2RenderingContext !== "undefined") {
      return <Viewer key={this.props.quality} {...this.props} canvasRef={this.watchCanvas} fail={this.fail} />;
    }
    if (this.props.tour) throw new Error("3D tour unavailable");
    return <div className="viewer-error" role="alert">
      <strong>3D view unavailable</strong>
      <span>Check your connection and try again. Use a browser with WebGL 2 and hardware acceleration enabled.</span>
      <button onClick={() => { track("retry", { stage: "viewer" }); this.setState({ failed: false }); }}>Retry 3D view</button>
    </div>;
  }
}

function Viewer({ canvasRef, fail, quality = preference(), onReady, onAvailabilityChange, room, showFurniture = true, wallMode = "adaptive", editing, view = "perspective", resetViewKey = 0, tour, evening = false, decorated = false }: Props & { canvasRef: Ref<HTMLCanvasElement>; fail: () => void }) {
  const [tier, setTier] = useState(() => initialTier(quality));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ready || !onAvailabilityChange) return;
    track("editor_ready", { tier });
    onAvailabilityChange(true);
    return () => onAvailabilityChange(false);
  }, [ready, onAvailabilityChange]);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const paused = usePaused();
  const high = tier === "High";
  const low = tier === "Low";
  const graphics = useMemo(() => ({
    tier, attempt, tour: !!tour, modelFailed: () => setMissing(true),
  }), [tier, attempt, !!tour]);
  const keys = useRef(new Set<string>());
  useEffect(() => {
    if (paused) keys.current.clear();
  }, [paused]);
  useEffect(() => {
    if (ready || paused) return;
    const timeout = setTimeout(() => { clearMaps(); fail(); }, 20000);
    return () => clearTimeout(timeout);
  }, [ready, paused, fail]);
  useEffect(() => {
    if (missing) track("load_failure", { stage: "models", hall: room.buildingId });
  }, [missing, room.buildingId]);
  function retryModels() {
    track("retry", { stage: "models", hall: room.buildingId });
    setMissing(false);
    setAttempt(n => n + 1);
  }
  const bounds = roomBounds(room);
  const distance = Math.max(bounds.width, bounds.depth);
  const invalidate = useRef<() => void>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLOutputElement>(null);
  const active = showFurniture && editing?.active;
  const scene = { room, showFurniture, wallMode, decor: decorated ? { home: !!tour, evening } : undefined };
  const walking = view === "walk";
  const stallAngles = useMemo<Record<string, number>>(() => ({}), [room.id]);
  return <>
    <Canvas ref={canvasRef} shadows={low ? false : "percentage"} frameloop={paused ? "never" : "demand"}
      dpr={high ? [1, 1.5] : low ? .75 : 1} gl={{ antialias: high }}
      style={{ touchAction: "none", cursor: "grab", background: evening ? "#343047" : "#e3e3e7" }} camera={{ fov: 45, near: 0.025, far: 100 }}>
      <Graphics.Provider value={graphics}>
      <Suspense fallback={tour ? null : <Html center><span role="status" className="scene-loading">Loading 3D room…</span></Html>}>
        {walking ? <>
          <FirstPerson keys={keys} wake={invalidate} key={`${room.id}-${resetViewKey}`} room={room} showFurniture={showFurniture} tour={tour} stallAngles={stallAngles} />
          <RoomModel {...scene} wallMode={tour?.intro ? "intro" : "inside"} selectedId={editing?.invalidId} invalid={!!editing?.invalidId} />
        </> : <>
          <FitCamera fitOnResize={!editing} room={room} view={view} resetKey={resetViewKey} padding={editing ? 1.05 : 1.13} />
          {editing ? <FurnitureInteraction {...scene} editing={editing} toolbar={toolbar} cursor={cursor} ring={ring} status={status} /> : <RoomModel {...scene} />}
          <OrbitControls makeDefault key={`${room.id}-${view}-${resetViewKey}`} target={[bounds.centerX, room.height * 0.4, bounds.centerZ]} enablePan enableZoom minDistance={Math.max(distance * 0.35, 1)} maxDistance={distance * 4} minPolarAngle={0} maxPolarAngle={view === "top" ? 0 : Math.PI / 2 - 0.05} />
        </>}

        {room.openings.filter(opening => isStall(room, opening)).map(opening =>
          <BathroomStall key={`${room.id}-${opening.id}`} opening={opening} wall={room.interiorWalls!.find(w => w.id === opening.wallId)!}
            angles={stallAngles} walking={walking} disabled={!!editing?.pending} />)}
        <Interior room={room} auto={quality === "Auto"} setTier={next => {
          track("graphics", { quality, tier: next, hall: room.buildingId });
          setTier(next);
        }} fail={tour?.onFallback ?? fail}
          onReady={() => { setReady(true); onReady?.(); }} evening={evening} showFurniture={showFurniture} decorated={decorated} inside={walking} />
      </Suspense>
      </Graphics.Provider>
    </Canvas>
    {missing && <button className="model-retry" onClick={retryModels}>Some models unavailable · Retry</button>}
    {editing && walking && <div className="walk-controls" role="group" aria-label="Walk">
      {(["W", "A", "S", "D"] as const).map((key, index) => {
        const code = "Key" + key;
        const stop = () => keys.current.delete(code);
        return <button key={key} aria-label={["Walk forward", "Walk left", "Walk backward", "Walk right"][index]}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            keys.current.add(code);
            invalidate.current?.();
          }} onLostPointerCapture={stop} onPointerUp={stop} onPointerCancel={stop}
          onKeyDown={event => { if (event.key === " " || event.key === "Enter") { keys.current.add(code); invalidate.current?.(); } }}
          onKeyUp={stop} onBlur={stop}>{["↑", "←", "↓", "→"][index]}</button>;
      })}
    </div>}
    {editing && !walking && <>
      <div className="edit-tools" role="group" aria-label="Editing controls">
        <button title="Undo (Ctrl/⌘ Z)" aria-label="Undo" disabled={!editing.canUndo} onClick={editing.undo}>↶</button>
        <button title="Redo (Ctrl/⌘ Shift Z)" aria-label="Redo" disabled={!editing.canRedo} onClick={editing.redo}>↷</button>
      </div>
      <div ref={cursor} hidden className="catalog-cursor">{editing.pending && <FurnitureThumbnail id={editing.pending.item.furnitureId} />}</div>
      {editing.pending && <button className="cancel-placement" onClick={editing.cancelPlacement}>Cancel · Esc</button>}
      <div ref={ring} className="rotation-ring" hidden={!active}>
        <button data-handle="rotate" title="Drag to rotate · Shift snaps to 90°" aria-label="Rotate around center" onClick={e => { if (!e.detail) editing.rotate(-15); }}>↻</button>
      </div>
      <output ref={status} className="placement-status" />
      <div ref={toolbar} className="item-tools" hidden={!active} role="group" aria-label="Selected furniture">
        {active && <ItemOptions item={active} room={room} editing={editing} />}
        <button data-handle="move" data-tip="Move · Drag or use arrows" aria-label="Drag to move">
          <svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4"/></svg>
        </button>
        <button data-handle="rotate" data-tip="Rotate · Drag or click for 15°" aria-label="Rotate" onClick={e => { if (!e.detail) editing.rotate(-15); }}>
          <svg viewBox="0 0 24 24"><path d="M21 10a9 9 0 1 1-3-5l3 3m0-6v6h-6"/></svg>
        </button>
        <button data-tip="Turn 90° · R or Shift R" aria-label="Turn 90 degrees" onClick={e => editing.rotate(e.shiftKey ? 90 : -90, !e.altKey)}>90°</button>
        <button disabled={!!editing.invalidId} data-tip="Duplicate · Ctrl/⌘ D" aria-label="Duplicate" onClick={editing.duplicate}>
          <svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg>
        </button>
        <button data-tip="Remove · Delete" aria-label="Remove" onClick={editing.removeFurniture}>
          <svg viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>
        </button>
      </div>
    </>}
  </>;
}

function ItemOptions({ item, room, editing }: { item: FurniturePlacement; room: Room; editing: Editing }) {
  const def = furniture[item.furnitureId];
  if (def.model === "bed") {
    const traditional = item.furnitureId === "traditional-bed";
    const levels = traditional ? traditionalBedLevels : bedLevels;
    const level = item.bedHeight ?? "high";
    return <div className="item-options">
      <select aria-label="Bed height" value={level} onChange={e => editing.place({ ...item, bedHeight: e.target.value as keyof typeof bedLevels })}>
        <option value="low">Low{traditional ? "" : " (est.)"}</option><option value="medium">Medium (est.)</option><option value="high">High{traditional ? " (est.)" : ""}</option>
      </select>
      <span>Mattress {levels[level] + 6}″{traditional ? " (est.)" : ""}<br />
        Rail clearance {levels[level] - (traditional ? 3 : 2.75)}″</span>
    </div>;
  }
  const traditional = "buildingId" in def && ["traditional", "suite"].includes(def.buildingId);
  if (traditional && def.category === "chair") {
    return <span className="item-options">19 × 21 × 32″ (est.)<br />Seat 18″ (est.)</span>;
  }
  if (traditional && def.category === "desk") {
    return <span className="item-options">42 × 26 × 56″<br />Shelf depth 12″{def.buildingId === "traditional" && " (est.)"}</span>;
  }
  if (isBedding(item)) {
    const variants = (Object.keys(furniture) as FurnitureId[]).filter(id => furniture[id].category === def.category);
    function changeVariant(furnitureId: FurnitureId) {
      const next = { ...item, furnitureId };
      const bed = room.defaultLayout.furniture.find(p => p.id === item.supportId);
      const top = bed && surface(bed, next);
      editing.place((top && fitSurface(top, next, inches(8))) || next);
    }
    return <div className="item-options">
      {variants.length > 1 && variants.includes(item.furnitureId) && <select aria-label="Bedding variant" value={item.furnitureId}
        onChange={e => changeVariant(e.target.value as FurnitureId)}>
        {variants.map(id => <option key={id} value={id}>{furniture[id].name}</option>)}
      </select>}
      <select aria-label="Bedding color" value={item.color ?? ""} onChange={e => editing.place({ ...item, color: e.target.value || undefined })}>
        <option value="">Original</option>
        {beddingColors.map((color, i) => <option key={color} value={color}>{["Ivory", "Sage", "Blue", "Clay", "Lilac", "Slate"][i]}</option>)}
      </select>
    </div>;
  }
  const base = room.defaultLayout.furniture.find(p => p.id === item.supportId);
  if (!base) {
    const levels = counterSurfaces(room, item).filter(top => top.id === item.supportId);
    if (!levels.length) return null;
    return <div className="item-options"><select aria-label="Counter or shelf position" value={item.elevation} onChange={e => {
      const top = levels.find(top => top.elevation === Number(e.target.value))!;
      const fit = fitSurface(top, item, top.depth);
      if (fit) editing.place(fit);
    }}>
      {levels.map((top, i) => {
        const fit = fitSurface(top, item, top.depth);
        return <option key={top.elevation} value={top.elevation} disabled={!fit || !canPlaceFurniture(room, room.defaultLayout.furniture, fit)}>
          {["Counter", "Lower shelf", "Upper shelf"][i]} · {Math.round(top.elevation / inches(1))}″
        </option>;
      })}
    </select></div>;
  }
  const definition = furniture[base.furnitureId];
  const measured = "placementInches" in definition && definition.placementInches;
  if (!measured && definition.category !== "shelving") return null;
  const top = surface(base, item);
  if (!top) return null;
  const levels = [top, ...cubbies(base, item)].map(cell => fitSurface(cell, { ...item, x: cell.x, z: cell.z }))
    .filter(fit => fit !== undefined)
    .filter(fit => !measured || canPlaceFurniture(room, room.defaultLayout.furniture, fit));
  if (levels.length < 2) return null;
  const index = levels.findIndex(fit => Math.abs(fit.elevation - item.elevation!) < 1e-6 && Math.hypot(fit.x - item.x, fit.z - item.z) < inches(7));
  return <div className="item-options"><select aria-label="Shelf position" value={Math.max(0, index)} onChange={e => editing.place(levels[Number(e.target.value)])}>
    {levels.map((fit, i) => <option key={i} value={i}>{measured ? `Position ${i + 1}` : i ? `Cube ${i}` : "Shelf top"} · {Math.round(fit.elevation / inches(1))}″</option>)}
  </select></div>;
}
