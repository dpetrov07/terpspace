"use client";

import { track, setContext, roomContext } from "@/lib/analytics";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { RoomViewer } from "@/components/RoomPreview";
import { preference, saveQuality, settings, type Quality } from "../room/graphics";
import { furniture } from "@/data/furniture";
import { isProductId, products } from "@/data/products";
import { residenceHalls, roomTypeLabel } from "@/data/rooms";
import { Icon } from "../PlanHeader";
import { FurnitureThumbnail } from "../FurnitureThumbnail";
import { FurnitureCatalog } from "./FurnitureCatalog";
import { useRoomEditor } from "./useRoomEditor";

const compactQuery = "(max-width: 1024px), (pointer: coarse) and (max-width: 1366px)";

export function RoomEditor({ roomId, example }: { roomId: string; example: boolean }) {
  const [available, setAvailable] = useState(false);
  const [quality, setQuality] = useState<Quality>("Auto");
  const [compact, setCompact] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(true);
  const [evening, setEvening] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const editor = useRoomEditor(roomId, example);
  const { room, layout, layouts, placements, selected, invalidId, message, dirty, active,
    showFurniture, setShowFurniture, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    changeLayout, select, addFurniture, save, reset } = editor;
  useEffect(() => {
    setQuality(preference());
    const media = matchMedia(compactQuery);
    const sync = () => {
      setCompact(media.matches);
      setItemsOpen(!media.matches);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const tutorial = useRef<HTMLDialogElement>(null);
  const started = useRef(0);
  const activity = useRef({ edited: false, dirty: false, saved: false });
  const hallId = room?.buildingId;
  const type = editor.exampleTitle ?? (room && roomTypeLabel(room));
  useEffect(() => {
    if (!hallId || !type) return;
    started.current = performance.now();
    function leave() {
      if (!started.current) return;
      track("editor_exit", { ...activity.current, seconds: Math.round((performance.now() - started.current) / 1000) });
      started.current = 0;
    }
    function resume(e: PageTransitionEvent) {
      if (e.persisted) started.current = performance.now();
    }
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", resume);
    return () => {
      leave();
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", resume);
      setContext({});
    };
  }, [hallId, type]);
  useEffect(() => {
    if (room && type) setContext(roomContext(room, type, quality));
  }, [hallId, type, quality]);
  useEffect(() => {
    activity.current = { edited: activity.current.edited || dirty, dirty, saved: editor.hasSave };
  }, [dirty, editor.hasSave]);
  const tutorialShown = useRef(false);
  useEffect(() => {
    if (!available || tutorialShown.current) return;
    tutorialShown.current = true;
    try {
      if (localStorage.getItem("terpspace:tutorial")) return;
      localStorage.setItem("terpspace:tutorial", "1");
    } catch {}
    tutorial.current?.showModal();
    track("tutorial", { action: "shown" });
  }, [available]);
  const previousView = useRef(view);
  useEffect(() => {
    if (view !== previousView.current) track("camera", { mode: view });
    previousView.current = view;
  }, [view]);
  if (!room) return <main className="viewer-error">
    {editor.failed ? <>
      <strong role="alert">Room unavailable. Check your connection.</strong>
      <button onClick={editor.retry}>Retry room</button>
      <Link href="/halls">Explore halls</Link>
    </> : <span role="status">Loading room…</span>}
  </main>;
  const storageError = message.startsWith("Could not");
  const hall = residenceHalls.find((candidate) => candidate.id === room.buildingId)!;
  function selectItem(id: string) {
    if (view === "walk") setView("perspective");
    setShowFurniture(true);
    select(id);
    if (compact) setItemsOpen(false);
  }
  const launch = !catalogOpen && <button disabled={!!invalidId} className="catalog-launch" aria-controls="furniture-catalog"
    onClick={() => { track("catalog_open", {}); if (compact) setItemsOpen(false); setCatalogOpen(true); }}>
    <span aria-hidden="true">＋</span> Add Furniture
  </button>;
  const resetButton = <button className="editor-reset" type="button" onClick={reset}><span aria-hidden="true">↶</span> Reset Layout</button>;
  const title = `${hall.name} · ${editor.exampleTitle ?? `Room ${room.plan?.roomNumber}`}`;
  return (
    <main className="editor-shell">
      <header className="editor-bar">
        <Brand className="editor-brand" onClick={() => track("navigation", { target: "home" })} />
        <span className="editor-room-title">{title}</span>
        <Link onClick={() => track("navigation", { target: "change_room" })} className="change-room" aria-label={`Change room, ${title}`} href={`/halls/${hall.id}?${example ? "example" : "room"}=${encodeURIComponent(roomId)}`}><span aria-hidden="true">‹</span><span className="desktop-label">Change Room</span><strong>{title}</strong></Link>
        <span className={storageError ? "save-badge warning" : dirty ? "save-badge unsaved" : "save-badge"}><span aria-hidden="true">{storageError ? "!" : dirty ? "•" : "✓"}</span>{storageError ? "Storage error" : dirty ? "Unsaved" : editor.hasSave ? "Saved" : "Ready"}</span>
      </header>
      <dialog ref={tutorial} className="editor-tutorial" aria-labelledby="tutorial-title"
        onClose={() => track("tutorial", { action: tutorial.current?.returnValue === "done" ? "done" : "dismissed" })}>
        <h2 id="tutorial-title">Plan your room</h2>
        <p>Drag furniture to move it. Select an item to rotate it or see its options.</p>
        <p>Choose Add Furniture, then tap or click the room to place an item.</p>
        <p>Save Layout keeps your changes in this browser only. Find them under My Rooms on the homepage.</p>
        <form method="dialog">
          <button value="dismiss">Skip</button>
          <button value="done" className="editor-save">Got it</button>
        </form>
      </dialog>
      <div className="editor-main">
        <section className="editor-canvas" aria-label="3D room editor">
          <div className={compact ? "editor-viewport compact" : "editor-viewport"}>
            <RoomViewer onAvailabilityChange={setAvailable} quality={quality} room={room} evening={evening} showFurniture={showFurniture} wallMode={wallMode} editing={editor} view={view} resetViewKey={resetViewKey} />
          </div>
          {view === "walk" && <span className="walk-hint">Drag to look around<span> · WASD to walk</span></span>}
          <div className="camera-controls" role="group" aria-label="Camera controls">
            <button type="button" className={view === "perspective" ? "active" : ""} onClick={() => setView("perspective")} title="Perspective view" aria-label="Perspective view" aria-pressed={view === "perspective"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m16 3 12 7v13l-12 7-12-7V10l12-7Zm0 14v13m0-13L4 10m12 7 12-7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>
            <button type="button" className={view === "top" ? "active" : ""} onClick={() => setView("top")} title="Top-down view" aria-label="Top-down view" aria-pressed={view === "top"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m3 11 13-7 13 7-13 7L3 11Zm0 6 13 7 13-7M3 23l13 7 13-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button type="button" className={view === "walk" ? "active" : ""} onClick={() => { editor.cancelPlacement(); setView("walk"); }} title="First-person view · WASD to move, drag to look" aria-label="First-person view" aria-pressed={view === "walk"}><Icon name="person" /></button>
            <button type="button" onClick={() => { track("camera", { mode: "reset" }); setResetViewKey(key => key + 1); }} title="Reset camera" aria-label="Reset camera"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M27 13a11 11 0 1 0 1 6M27 5v8h-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <button title="Cozy evening lighting" aria-label="Cozy evening lighting" aria-pressed={evening} className={evening ? "active" : ""} onClick={() => { track("display", { option: "lighting", enabled: !evening }); setEvening(!evening); }}><Icon name={evening ? "moon" : "sun"} /></button>
            {view !== "walk" && <button type="button" className={wallMode === "transparent" ? "active" : ""} onClick={() => { track("display", { option: "walls", enabled: wallMode === "adaptive" }); setWallMode(wallMode === "adaptive" ? "transparent" : "adaptive"); }} title={wallMode === "adaptive" ? "Show transparent walls" : "Use camera-facing walls"} aria-label={wallMode === "adaptive" ? "Show transparent walls" : "Use camera-facing walls"} aria-pressed={wallMode === "transparent"}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 6h22v20H5zM12 6v20M20 6v20" stroke="currentColor" strokeWidth="2" strokeDasharray="4 2" /></svg></button>}
          </div>
        </section>
        <aside className="editor-sidebar" aria-label="Furniture controls">
          {!compact && launch}
          <div className="editor-bottom">
            {compact && launch}
            <button disabled={!!invalidId || !!editor.pending} className="editor-save" type="button" onClick={save}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 3h13l4 4v14H3V3h1Zm3 0v7h9V3M7 21v-7h10v7" /></svg> Save Layout</button>
            {!compact && resetButton}
            <p className="editor-status" role="status">{message}</p>
          </div>
          <div className="editor-panels">
            <details className="room-items" open={itemsOpen} onToggle={event => setItemsOpen(event.currentTarget.open)}>
              <summary>Room Items ({placements.length})</summary>
              {placements.map((item, index) => (
                <button key={item.id} disabled={!!invalidId && invalidId !== item.id} aria-pressed={item.id === selected} onClick={() => selectItem(item.id)}>
                  <FurnitureThumbnail id={item.furnitureId} />
                  {furniture[item.furnitureId].name}
                  <span>#{index + 1}</span>
                </button>
              ))}
              {active && isProductId(active.furnitureId) && <a onClick={() => {
                const id = active.furnitureId;
                if (isProductId(id)) track("retailer_click", { source: "items", product: id, category: products[id].category, retailer: products[id].retailer });
              }} href={products[active.furnitureId].affiliateUrl ?? products[active.furnitureId].productUrl} target="_blank" rel="noopener noreferrer">
                View {furniture[active.furnitureId].name} at {products[active.furnitureId].retailer} ↗
              </a>}
              {!placements.length && <p>Add furniture from the catalog.</p>}
            </details>
            <details className="editor-options">
              <summary>Room Options</summary>
              <p>Layouts are saved only in this browser. Reset Layout deletes the saved layout.</p>
              {example && <p>Room dimensions and furnishings are representative and may vary.</p>}
              <label>Graphics
                <select value={quality} onChange={event => {
                  const value = event.target.value as Quality;
                  track("graphics", { quality: value });
                  setQuality(value);
                  saveQuality(value);
                }}>
                  {settings.map(setting => <option key={setting}>{setting}</option>)}
                </select>
              </label>
              {layouts.length > 1 && <fieldset>
                <legend>Starting layout</legend>
                {layouts.map(candidate => <label key={candidate.id}>
                  <input type="radio" name="layout" checked={layout.id === candidate.id} onChange={() => changeLayout(candidate.id)} />
                  {candidate.name.replace(" · illustrative", "")}
                </label>)}
              </fieldset>}
              <label><input type="checkbox" checked={showFurniture} onChange={e => { track("display", { option: "furniture", enabled: e.target.checked }); setShowFurniture(e.target.checked); select(null); }} /> Show furniture</label>
            </details>
            {compact && resetButton}
          </div>
        </aside>
        <FurnitureCatalog compact={compact} open={catalogOpen && !invalidId} setOpen={setCatalogOpen}
          room={room} shoppingKey={`terpspace:shopping:v1:${example ? "example:" : ""}${roomId}:${layout.id}`}
          add={available ? addFurniture : undefined} />
      </div>
    </main>
  );
}
