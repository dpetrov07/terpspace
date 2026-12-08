"use client";

import Link from "next/link";
import { RoomViewer } from "@/components/RoomViewer";
import { furniture, type FurnitureId } from "@/data/furniture";
import { residenceHalls } from "@/data/rooms";
import { useRoomEditor } from "./useRoomEditor";

export function RoomEditor() {
  const { room, layout, layouts, placements, selected, message, dirty, invalid, active, availableFurniture, selectedAddId,
    showFurniture, setShowFurniture, setAddId, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    changeLayout, select, move, rotate, cancelPlacement, addFurniture, removeFurniture, save, reset } = useRoomEditor();
  if (!room) return <main className="editor-shell">Loading room…</main>;
  const hall = residenceHalls.find((candidate) => candidate.id === room.buildingId)!;
  return (
    <main className="editor-shell">
      <header className="editor-bar">
        <Link className="editor-brand" href="/" aria-label="DormPlanner home" onClick={(event) => { if (invalid) event.preventDefault(); }}>
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 7v18m0-5h22v5M9 17V12h5a3 3 0 0 1 3 3v2m0 0v-5h7a3 3 0 0 1 3 3v2H5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>DormPlanner</span>
        </Link>
        <span className="editor-room-title">{hall.name} · Room {room.plan?.roomNumber}</span>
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
            <div className="editor-add-body"><label className="visually-hidden" htmlFor="add-furniture">Furniture type</label><select id="add-furniture" value={selectedAddId ?? ""} disabled={Boolean(invalid) || !availableFurniture.length} onChange={(event) => setAddId(event.target.value as FurnitureId)}>{availableFurniture.map((id) => <option key={id} value={id}>{furniture[id].name}</option>)}</select><button type="button" onClick={addFurniture} disabled={Boolean(invalid) || !availableFurniture.length}>Add to room</button></div>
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
