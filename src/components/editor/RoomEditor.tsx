"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { RoomViewer } from "@/components/RoomViewer";
import { furniture } from "@/data/furniture";
import { isProductId, products } from "@/data/products";
import { residenceHalls } from "@/data/rooms";
import { Icon } from "../PlanHeader";
import { FurnitureThumbnail } from "../FurnitureThumbnail";
import { FurnitureCatalog } from "./FurnitureCatalog";
import { useRoomEditor } from "./useRoomEditor";

export function RoomEditor({ roomId, example }: { roomId: string; example: boolean }) {
  const sidebar = useRef<HTMLElement>(null);
  const [decorated, setDecorated] = useState(false);
  const [evening, setEvening] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const editor = useRoomEditor(roomId, example);
  const { room, layout, layouts, placements, selected, message, dirty, active, availableFurniture,
    showFurniture, setShowFurniture, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    changeLayout, select, addFurniture, save, reset } = editor;
  if (!room) return <main className="editor-shell">Loading room…</main>;
  const hall = residenceHalls.find((candidate) => candidate.id === room.buildingId)!;
  function selectItem(id: string) {
    if (view === "walk") setView("perspective");
    setShowFurniture(true);
    select(id);
    sidebar.current?.scrollTo(0, 0);
  }
  return (
    <main className="editor-shell">
      <header className="editor-bar">
        <Link className="editor-brand" href="/" aria-label="DormPlanner home">
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 7v18m0-5h22v5M9 17V12h5a3 3 0 0 1 3 3v2m0 0v-5h7a3 3 0 0 1 3 3v2H5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>DormPlanner</span>
        </Link>
        <span className="editor-room-title">{hall.name} · {example ? "Representative layout" : `Room ${room.plan?.roomNumber}`}</span>
        <Link className="change-room" href={`/halls/${hall.id}?${example ? "example" : "room"}=${encodeURIComponent(roomId)}`}><span aria-hidden="true">‹</span> Change Room</Link>
        <span className={message === "Could not save on this device." ? "save-badge warning" : dirty ? "save-badge unsaved" : "save-badge"}><span aria-hidden="true">{message === "Could not save on this device." ? "!" : dirty ? "•" : "✓"}</span>{message === "Could not save on this device." ? "Save failed" : dirty ? "Unsaved" : "Saved"}</span>
      </header>
      <div className="editor-main">
        <section className="editor-canvas" aria-label="3D room editor">
          <RoomViewer room={room} decorated={decorated} evening={evening} showFurniture={showFurniture} wallMode={wallMode} editing={editor} view={view} resetViewKey={resetViewKey} />
          {view === "walk" && <span className="walk-hint">WASD to move · Drag to look around</span>}
          <div className="camera-controls" role="group" aria-label="Camera controls">
            <button type="button" className={view === "perspective" ? "active" : ""} onClick={() => setView("perspective")} title="Perspective view" aria-label="Perspective view" aria-pressed={view === "perspective"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m16 3 12 7v13l-12 7-12-7V10l12-7Zm0 14v13m0-13L4 10m12 7 12-7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>
            <button type="button" className={view === "top" ? "active" : ""} onClick={() => setView("top")} title="Top-down view" aria-label="Top-down view" aria-pressed={view === "top"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m3 11 13-7 13 7-13 7L3 11Zm0 6 13 7 13-7M3 23l13 7 13-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button type="button" className={view === "walk" ? "active" : ""} onClick={() => setView("walk")} title="First-person view · WASD to move, drag to look" aria-label="First-person view" aria-pressed={view === "walk"}><Icon name="person" /></button>
            <button type="button" onClick={() => setResetViewKey((key) => key + 1)} title="Reset camera" aria-label="Reset camera"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M27 13a11 11 0 1 0 1 6M27 5v8h-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button title="Cozy evening lighting" aria-label="Cozy evening lighting" aria-pressed={evening} className={evening ? "active" : ""} onClick={() => setEvening(!evening)}><Icon name={evening ? "moon" : "sun"} /></button>
            {view !== "walk" && <button type="button" className={wallMode === "transparent" ? "active" : ""} onClick={() => setWallMode((mode) => mode === "adaptive" ? "transparent" : "adaptive")} title={wallMode === "adaptive" ? "Show transparent walls" : "Use camera-facing walls"} aria-label={wallMode === "adaptive" ? "Show transparent walls" : "Use camera-facing walls"} aria-pressed={wallMode === "transparent"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 6h22v20H5zM12 6v20M20 6v20" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" /></svg></button>}
          </div>
        </section>
        <aside ref={sidebar} className="editor-sidebar" aria-label="Furniture controls">
          {!catalogOpen && <button className="catalog-launch" aria-controls="furniture-catalog" onClick={() => setCatalogOpen(true)}>
            <span aria-hidden="true">＋</span> Add Furniture
          </button>}
          <h1>Selected Item</h1>
          <div className="selected-card">
            <span className="item-tile">{active ? <FurnitureThumbnail id={active.furnitureId} /> : <Icon name="design" />}</span>
            {active ? <div>
              <strong>{furniture[active.furnitureId].name}</strong>
              {isProductId(active.furnitureId) && <a href={products[active.furnitureId].affiliateUrl ?? products[active.furnitureId].productUrl} target="_blank" rel="noopener noreferrer">
                View at {products[active.furnitureId].retailer} ↗
              </a>}
            </div> : <span>Select an item in the room or the list below.</span>}
            {active && <button aria-label="Clear selection" onClick={() => select(null)}>×</button>}
          </div>
          {active && view !== "walk" && <p className="editing-hint">Arrow keys move 1″ · Shift for ¼″<br />R turns 90° · Hold Alt to skip snapping</p>}
          <div className="editor-divider" />
          <div className="editor-bottom">
            <button className="editor-save" type="button" onClick={save}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 3h13l4 4v14H3V3h1Zm3 0v7h9V3M7 21v-7h10v7" /></svg> Save Layout</button>
            <button className="editor-reset" type="button" onClick={reset}><span aria-hidden="true">↶</span> Reset Layout</button>
            <p className="editor-status" role="status">{message}</p>
          </div>
          <details className="room-items" open>
            <summary>Room Items ({placements.length})</summary>
            {placements.map((item, index) => (
              <button key={item.id} aria-pressed={item.id === selected} onClick={() => selectItem(item.id)}>
                <FurnitureThumbnail id={item.furnitureId} />
                {furniture[item.furnitureId].name}
                <span>#{index + 1}</span>
              </button>
            ))}
            {!placements.length && <p>Add furniture from the catalog.</p>}
          </details>
          <details className="editor-options">
            <summary>Room Options</summary>
            <fieldset>
              <legend>Starting layout</legend>
              {layouts.map(candidate => <label key={candidate.id}>
                <input type="radio" name="layout" checked={layout.id === candidate.id} onChange={() => changeLayout(candidate.id)} />
                {candidate.name.replace(" · illustrative", "")}
              </label>)}
            </fieldset>
            <label><input type="checkbox" checked={showFurniture} onChange={event => { setShowFurniture(event.target.checked); select(null); }} /> Show furniture</label>
            <label><input type="checkbox" checked={decorated} onChange={event => setDecorated(event.target.checked)} /> Preview bedding and accessories</label>
          </details>
        </aside>
        <FurnitureCatalog open={catalogOpen} setOpen={setCatalogOpen} available={availableFurniture} add={addFurniture} />
      </div>
    </main>
  );
}
