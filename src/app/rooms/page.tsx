"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RoomViewer } from "@/components/RoomViewer";
import { furniture, type FurnitureId } from "@/data/furniture";
import { layoutsByRoom, rooms } from "@/data/rooms";
import { inches } from "@/data/units";
import { roomBounds } from "@/data/room-geometry";
import { canPlaceFurniture } from "@/lib/furniture-layouts";
import type { FurniturePlacement, Room } from "@/data/room";

const addable = (Object.keys(furniture) as FurnitureId[]).filter((id) => furniture[id].category !== "mattress");
const storageKey = (roomId: string) => `umd-room-layout:v1:${roomId}`;

type Edit = { roomId: string; furniture: FurniturePlacement[]; selected: string | null; message: string; dirty: boolean; invalid?: { original: FurniturePlacement; dirty: boolean } };

function readSaved(room: Room) {
  try {
    const raw = localStorage.getItem(storageKey(room.id));
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const saved = data as { version?: unknown; layoutId?: unknown; furniture?: unknown };
    if (saved.version !== 1 || typeof saved.layoutId !== "string" || !layoutsByRoom[room.id].some((layout) => layout.id === saved.layoutId) || !Array.isArray(saved.furniture)) return null;
    const items = saved.furniture as FurniturePlacement[];
    if (new Set(items.map((item) => item?.id)).size !== items.length || !items.every((item) =>
      item && typeof item.id === "string" && typeof item.furnitureId === "string" && item.furnitureId in furniture &&
      furniture[item.furnitureId].category !== "mattress" && Number.isFinite(item.x) && Number.isFinite(item.z) &&
      Number.isInteger(item.rotation) && item.rotation >= 0 && item.rotation < 360 && item.rotation % 90 === 0)) return null;
    if (!items.every((item) => canPlaceFurniture(room, items, item))) return null;
    return { layoutId: saved.layoutId, furniture: items };
  } catch { return null; }
}

export default function RoomsPage() {
  const [roomId, setRoomId] = useState(rooms[0].id);
  const [showFurniture, setShowFurniture] = useState(true);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const [addId, setAddId] = useState<FurnitureId>("pyon-chen-desk");
  const [view, setView] = useState<"perspective" | "top">("perspective");
  const [wallMode, setWallMode] = useState<"adaptive" | "transparent">("adaptive");
  const [resetViewKey, setResetViewKey] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const definition = rooms.find((candidate) => candidate.id === roomId)!;
  const layouts = layoutsByRoom[roomId];
  const layout = layouts.find((candidate) => candidate.id === layoutId) ?? layouts[0];
  const placements = edit?.roomId === roomId ? edit.furniture : layout.furniture;
  const selected = edit?.roomId === roomId ? edit.selected : placements[0]?.id ?? null;
  const message = edit?.roomId === roomId ? edit.message : "";
  const dirty = edit?.roomId === roomId && edit.dirty;
  const invalid = edit?.roomId === roomId ? edit.invalid : undefined;
  const room = { ...definition, defaultLayout: { source: layout.source, furniture: placements } };
  const bounds = roomBounds(room);
  const active = placements.find((item) => item.id === selected);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("room");
    if (requested && rooms.some((candidate) => candidate.id === requested)) setRoomId(requested);
  }, []);

  useEffect(() => {
    const selectedRoom = rooms.find((candidate) => candidate.id === roomId)!;
    const saved = readSaved(selectedRoom);
    setLayoutId(saved?.layoutId ?? null);
    setEdit(saved ? { roomId, furniture: saved.furniture, selected: saved.furniture[0]?.id ?? null, message: "Saved layout loaded.", dirty: false } : null);
  }, [roomId]);

  useEffect(() => {
    if (!invalid) return;
    const url = window.location.href;
    const state = window.history.state;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const blockBack = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.history.pushState(state, "", url);
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("popstate", blockBack, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("popstate", blockBack, true);
    };
  }, [Boolean(invalid)]);

  function changeLayout(id: string) {
    if (invalid) return;
    const next = layouts.find((candidate) => candidate.id === id)!;
    setLayoutId(id);
    setEdit({ roomId, furniture: next.furniture, selected: null, message: "Starting layout selected. Save to keep it for this room.", dirty: true });
  }
  function select(id: string | null) {
    if (invalid) return;
    setEdit({ roomId, furniture: placements, selected: id, message: "", dirty: Boolean(dirty) });
  }
  function place(item: FurniturePlacement) {
    if (invalid && selected !== item.id) return;
    const fits = canPlaceFurniture(room, placements, item);
    const original = invalid ?? { original: placements.find((current) => current.id === item.id)!, dirty: Boolean(dirty) };
    setEdit({ roomId, furniture: placements.map((current) => current.id === item.id ? item : current), selected: item.id,
      message: fits ? "" : "Placement blocked. Move or rotate this item until it fits, or revert its placement.", dirty: fits ? true : original.dirty,
      invalid: fits ? undefined : original });
  }
  function move(item: FurniturePlacement) {
    if (invalid) {
      place(item);
      return true;
    }
    if (!canPlaceFurniture(room, placements, item)) return false;
    setEdit({ roomId, furniture: placements.map((current) => current.id === item.id ? item : current), selected: item.id, message: "", dirty: true });
    return true;
  }
  function rotate(degrees: number) {
    if (!active) return;
    place({ ...active, rotation: (active.rotation + degrees + 360) % 360 });
  }
  function cancelPlacement() {
    if (!invalid) return;
    setEdit({ roomId, furniture: placements.map((item) => item.id === invalid.original.id ? invalid.original : item), selected: invalid.original.id, message: "Placement canceled.", dirty: invalid.dirty });
  }
  function addFurniture() {
    if (invalid) return;
    const candidates: FurniturePlacement[] = [];
    const id = `added-${crypto.randomUUID()}`;
    for (const rotation of [0, 90]) for (let x = bounds.centerX - bounds.width / 2; x <= bounds.centerX + bounds.width / 2; x += inches(6)) for (let z = bounds.centerZ - bounds.depth / 2; z <= bounds.centerZ + bounds.depth / 2; z += inches(6)) {
      candidates.push({ id, furnitureId: addId, x, z, rotation });
    }
    candidates.sort((a, b) => (a.x - bounds.centerX) ** 2 + (a.z - bounds.centerZ) ** 2 - (b.x - bounds.centerX) ** 2 - (b.z - bounds.centerZ) ** 2);
    const item = candidates.find((candidate) => canPlaceFurniture(room, placements, candidate));
    if (!item) { setEdit({ roomId, furniture: placements, selected, message: `No clear spot for ${furniture[addId].name.toLowerCase()}.`, dirty: Boolean(dirty) }); return; }
    setShowFurniture(true);
    setEdit({ roomId, furniture: [...placements, item], selected: item.id, message: `${furniture[addId].name} added. Drag to position it.`, dirty: true });
  }
  function removeFurniture() {
    if (!active || invalid) return;
    setEdit({ roomId, furniture: placements.filter((item) => item.id !== active.id), selected: null, message: `${furniture[active.furnitureId].name} removed.`, dirty: true });
  }
  function save() {
    if (invalid) return;
    try {
      localStorage.setItem(storageKey(roomId), JSON.stringify({ version: 1, layoutId: layout.id, furniture: placements }));
      setEdit({ roomId, furniture: placements, selected, message: "Layout saved on this device.", dirty: false });
    } catch { setEdit({ roomId, furniture: placements, selected, message: "Could not save on this device.", dirty: Boolean(dirty) }); }
  }
  function reset() {
    if (invalid) return;
    try { localStorage.removeItem(storageKey(roomId)); } catch { /* Storage may be unavailable. */ }
    setEdit({ roomId, furniture: layout.furniture, selected: null, message: "Starting layout restored.", dirty: false });
  }

  return (
    <main className="editor-shell">
      <header className="editor-bar">
        <Link className="editor-brand" href="/" aria-label="DormPlanner home" onClick={(event) => { if (invalid) event.preventDefault(); }}>
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 7v18m0-5h22v5M9 17V12h5a3 3 0 0 1 3 3v2m0 0v-5h7a3 3 0 0 1 3 3v2H5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>DormPlanner</span>
        </Link>
        <span className="editor-room-title">Pyon-Chen Hall · Room {room.plan?.roomNumber}</span>
        <Link className="change-room" href="/" aria-disabled={Boolean(invalid)} onClick={(event) => { if (invalid) event.preventDefault(); }}><span aria-hidden="true">‹</span> Change Room</Link>
        <span className={invalid || message === "Could not save on this device." ? "save-badge warning" : dirty ? "save-badge unsaved" : "save-badge"}><span aria-hidden="true">{invalid || message === "Could not save on this device." ? "!" : dirty ? "•" : "✓"}</span>{invalid ? "Fix placement" : message === "Could not save on this device." ? "Save failed" : dirty ? "Unsaved" : "Saved"}</span>
      </header>
      <div className="editor-main">
        <section className="editor-canvas" aria-label="3D room editor">
          <RoomViewer room={room} showFurniture={showFurniture} wallMode={wallMode} selectedId={selected} invalidId={invalid ? selected : null} onSelect={select} onMove={move} view={view} resetViewKey={resetViewKey} />
          <div className="camera-controls" role="group" aria-label="Camera controls">
            <button type="button" className={view === "perspective" ? "active" : ""} onClick={() => setView("perspective")} title="Perspective view" aria-label="Perspective view" aria-pressed={view === "perspective"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m16 3 12 7v13l-12 7-12-7V10l12-7Zm0 14v13m0-13L4 10m12 7 12-7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>
            <button type="button" className={view === "top" ? "active" : ""} onClick={() => setView("top")} title="Top-down view" aria-label="Top-down view" aria-pressed={view === "top"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m3 11 13-7 13 7-13 7L3 11Zm0 6 13 7 13-7M3 23l13 7 13-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button type="button" onClick={() => setResetViewKey((key) => key + 1)} title="Reset camera" aria-label="Reset camera"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M27 13a11 11 0 1 0 1 6M27 5v8h-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button type="button" className={wallMode === "transparent" ? "active" : ""} onClick={() => setWallMode((mode) => mode === "adaptive" ? "transparent" : "adaptive")} title={wallMode === "adaptive" ? "Show transparent walls" : "Use camera-facing walls"} aria-label={wallMode === "adaptive" ? "Show transparent walls" : "Use camera-facing walls"} aria-pressed={wallMode === "transparent"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 6h22v20H5zM12 6v20M20 6v20" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" /></svg></button>
          </div>
          {invalid && <div className="canvas-warning" role="status">Move or rotate the red item until it fits, or revert its placement.</div>}
        </section>
        <aside className="editor-sidebar" aria-label="Furniture controls">
          <h1>Selected Item</h1>
          <div className="item-picker">
            <span className="item-tile" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><path d="m24 5 17 10v18L24 43 7 33V15L24 5Zm0 19v19m0-19L7 15m17 9 17-9" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></span>
            <label className="visually-hidden" htmlFor="selected-furniture">Selected furniture</label>
            <select id="selected-furniture" value={selected ?? ""} disabled={Boolean(invalid)} onChange={(event) => { setShowFurniture(true); select(event.target.value || null); }}>
              <option value="">Select furniture</option>
              {placements.map((item) => <option key={item.id} value={item.id}>{furniture[item.furnitureId].name}{item.id.startsWith("added-") ? " · added" : ""}</option>)}
            </select>
          </div>
          <div className="editor-rotate">
            <button type="button" onClick={() => rotate(-90)} disabled={!active} aria-label="Rotate selected furniture left 90 degrees"><span aria-hidden="true">↶</span> Rotate Left</button>
            <button type="button" onClick={() => rotate(90)} disabled={!active} aria-label="Rotate selected furniture right 90 degrees"><span aria-hidden="true">↷</span> Rotate Right</button>
          </div>
          {invalid && <button className="revert-button" type="button" onClick={cancelPlacement}>Revert placement</button>}
          <div className="editor-divider" />
          <details className="editor-add">
            <summary><span aria-hidden="true">＋</span> Add Furniture <span className="summary-chevron" aria-hidden="true">⌄</span></summary>
            <div className="editor-add-body"><label className="visually-hidden" htmlFor="add-furniture">Furniture type</label><select id="add-furniture" value={addId} disabled={Boolean(invalid)} onChange={(event) => setAddId(event.target.value as FurnitureId)}>{addable.map((id) => <option key={id} value={id}>{furniture[id].name}</option>)}</select><button type="button" onClick={addFurniture} disabled={Boolean(invalid)}>Add to room</button></div>
          </details>
          <div className="editor-divider" />
          <button className="editor-remove" type="button" onClick={removeFurniture} disabled={!active || Boolean(invalid)}><span aria-hidden="true">♜</span> Remove Item</button>
          <div className="editor-bottom">
            <button className="editor-save" type="button" onClick={save} disabled={Boolean(invalid)}><span aria-hidden="true">▣</span> Save Layout</button>
            <button className="editor-reset" type="button" onClick={reset} disabled={Boolean(invalid)}><span aria-hidden="true">↶</span> Reset Layout</button>
            <details className="editor-options"><summary>Room options</summary><label>Starting layout<select value={layout.id} disabled={Boolean(invalid)} onChange={(event) => changeLayout(event.target.value)}>{layouts.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name.replace(" · illustrative", "")}</option>)}</select></label><label className="editor-show"><input type="checkbox" checked={showFurniture} disabled={Boolean(invalid)} onChange={(event) => setShowFurniture(event.target.checked)} /> Show furniture</label></details>
            <p className={invalid ? "editor-status blocked" : "editor-status"} role="status">{message}</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
