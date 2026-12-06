"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RoomViewer } from "@/components/RoomViewer";
import { RoomFootprint } from "@/components/RoomFootprint";
import { furniture, furnitureSources, type FurnitureId } from "@/data/furniture";
import { layoutsByRoom, rooms } from "@/data/rooms";
import facilities from "../../../floor_plans/pyon-chen-facilities-areas.json";
import { displayInches, feetAndInches, inches } from "@/data/units";
import { roomAreaSquareFeet, roomBounds } from "@/data/room-geometry";
import { canPlaceFurniture } from "@/lib/furniture-layouts";
import type { FurniturePlacement, Room } from "@/data/room";

const areas: Record<string, number> = facilities.squareFeetByRoom;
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
  const [roomQuery, setRoomQuery] = useState("");
  const [roomSearchOpen, setRoomSearchOpen] = useState(false);
  const [edit, setEdit] = useState<Edit | null>(null);
  const definition = rooms.find((candidate) => candidate.id === roomId)!;
  const layouts = layoutsByRoom[roomId];
  const layout = layouts.find((candidate) => candidate.id === layoutId) ?? layouts[0];
  const placements = edit?.roomId === roomId ? edit.furniture : layout.furniture;
  const selected = edit?.roomId === roomId ? edit.selected : null;
  const message = edit?.roomId === roomId ? edit.message : "";
  const dirty = edit?.roomId === roomId && edit.dirty;
  const invalid = edit?.roomId === roomId ? edit.invalid : undefined;
  const room = { ...definition, defaultLayout: { source: layout.source, furniture: placements } };
  const floor = room.plan!.roomNumber[0];
  const floorRooms = rooms.filter((candidate) => candidate.plan?.roomNumber.startsWith(floor)).sort((a, b) => a.plan!.roomNumber.localeCompare(b.plan!.roomNumber));
  const matchingRooms = floorRooms.filter((candidate) => candidate.plan!.roomNumber.includes(roomQuery.trim()));
  const modeled = new Set(rooms.map((candidate) => candidate.plan?.roomNumber));
  const unavailable = Object.keys(areas).filter((number) => number.startsWith(floor) && !modeled.has(number));
  const bounds = roomBounds(room);
  const area = roomAreaSquareFeet(room);
  const difference = room.reportedArea ? area - room.reportedArea.squareFeet : undefined;
  const placedFurniture = [...new Set(placements.map((item) => item.furnitureId))].map((id) => furniture[id]);
  const active = placements.find((item) => item.id === selected);

  useEffect(() => {
    const selectedRoom = rooms.find((candidate) => candidate.id === roomId)!;
    const saved = readSaved(selectedRoom);
    setLayoutId(saved?.layoutId ?? null);
    setEdit(saved ? { roomId, furniture: saved.furniture, selected: null, message: "Saved layout loaded.", dirty: false } : null);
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

  function chooseRoom(id: string) {
    if (invalid) return;
    setRoomId(id);
    setRoomQuery("");
    setRoomSearchOpen(false);
  }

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
  function move(item: FurniturePlacement) { place(item); }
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
    <main className="planner-page">
      <header className="app-header">
        <Link className="brand" href="/" aria-label="Maryland Room Planner home" onClick={(event) => { if (invalid) event.preventDefault(); }}><span className="brand-mark">M</span><span>Maryland <strong>Room Planner</strong></span></Link>
        <span className="header-context">Pyon-Chen Hall <span>·</span> {rooms.length} room previews</span>
      </header>
      <div className="editor-heading">
        <div><p className="section-label">Plan your space</p><h1>Room {room.plan?.roomNumber}</h1><p>Floor {floor} · Plan-based model · Room use not officially confirmed</p></div>
        <div className="room-size"><span>Approximate footprint</span><strong>{feetAndInches(bounds.width)} × {feetAndInches(bounds.depth)}</strong></div>
      </div>
      <nav className="room-controls" aria-label="Room selection">
        <div className="floor-selector" role="group" aria-label="Floor"><span>Floor</span><div>{"123456".split("").map((value) => <button key={value} type="button" aria-pressed={floor === value} disabled={Boolean(invalid)} onClick={() => { if (value !== floor) chooseRoom(rooms.find((candidate) => candidate.plan?.roomNumber.startsWith(value))!.id); }}>{value}</button>)}</div></div>
        <div className="room-search" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setRoomSearchOpen(false); setRoomQuery(""); } }}>
          <label htmlFor="room-search">Room</label><input id="room-search" type="search" autoComplete="off" value={roomSearchOpen ? roomQuery : room.plan!.roomNumber} disabled={Boolean(invalid)} placeholder="Search room number" onFocus={() => setRoomSearchOpen(true)} onChange={(event) => { setRoomQuery(event.target.value); setRoomSearchOpen(true); }} onKeyDown={(event) => { if (event.key === "Escape") { setRoomSearchOpen(false); setRoomQuery(""); event.currentTarget.blur(); } else if (event.key === "Enter" && matchingRooms.length === 1) chooseRoom(matchingRooms[0].id); }} aria-expanded={roomSearchOpen} aria-controls="room-search-results" />
          {roomSearchOpen && <div className="room-search-results" id="room-search-results">{matchingRooms.length ? matchingRooms.map((candidate) => <button key={candidate.id} type="button" className={candidate.id === roomId ? "current" : ""} onClick={() => chooseRoom(candidate.id)}>{candidate.plan!.roomNumber}</button>) : <p>No modeled rooms match.</p>}</div>}
        </div>
        <label>Starting layout<select value={layout.id} disabled={Boolean(invalid)} onChange={(event) => changeLayout(event.target.value)}>{layouts.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name.replace(" · illustrative", "")}</option>)}</select></label>
        <span className="room-count">{floorRooms.length} modeled on floor {floor}</span>
      </nav>
      <section className="workspace" aria-label="Room planner">
        <div className="viewer">
          <RoomViewer key={roomId} room={room} showFurniture={showFurniture} selectedId={selected} invalidId={invalid ? selected : null} onSelect={select} onMove={move} />
          <div className={invalid ? "viewer-hint blocked" : "viewer-hint"}>{invalid ? "Placement blocked — move or rotate the red item, or revert." : <>Drag furniture to move <span>·</span> Drag space to orbit <span>·</span> Right drag to pan <span>·</span> Scroll to zoom</>}</div>
        </div>
        <aside className="details" aria-label="Furniture controls">
          <div className="panel-top"><h2>Furniture</h2><label className="furniture-toggle"><input type="checkbox" checked={showFurniture} disabled={Boolean(invalid)} onChange={(event) => setShowFurniture(event.target.checked)} /> Show</label></div>
          <div className="furniture-list">{placements.length ? placements.map((item) => <button key={item.id} type="button" disabled={Boolean(invalid && selected !== item.id)} className={selected === item.id ? "furniture-row selected" : "furniture-row"} onClick={() => { setShowFurniture(true); select(item.id); }}><span>{furniture[item.furnitureId].name}</span><small>{item.id.startsWith("added-") ? "Added" : "Starting"}</small></button>) : <p className="empty-note">This layout is empty. Add furniture below.</p>}</div>
          <div className="panel-section selected-controls"><h3>{active ? furniture[active.furnitureId].name : "Select an item"}</h3>{active && !invalid && <p className="muted">{displayInches(furniture[active.furnitureId].dimensions.length)}″ × {displayInches(furniture[active.furnitureId].dimensions.depth)}″</p>}<div className="button-row"><button type="button" onClick={() => rotate(-90)} disabled={!active} aria-label="Rotate selected furniture left 90 degrees">↶ Turn left</button><button type="button" onClick={() => rotate(90)} disabled={!active} aria-label="Rotate selected furniture right 90 degrees">Turn right ↷</button></div>{invalid ? <button className="cancel-button" type="button" onClick={cancelPlacement}>Revert placement</button> : <button className="remove-button" type="button" onClick={removeFurniture} disabled={!active}>Remove selected</button>}</div>
          <div className="panel-section add-controls"><h3>Add furniture</h3><label className="visually-hidden" htmlFor="add-furniture">Furniture type</label><select id="add-furniture" value={addId} disabled={Boolean(invalid)} onChange={(event) => setAddId(event.target.value as FurnitureId)}>{addable.map((id) => <option key={id} value={id}>{furniture[id].name}</option>)}</select><button className="add-button" type="button" onClick={addFurniture} disabled={Boolean(invalid)}>Add to room</button></div>
          <div className="save-section"><button className="primary-button" type="button" onClick={save} disabled={Boolean(invalid)}>Save layout</button><button type="button" onClick={reset} disabled={Boolean(invalid)}>Reset</button></div>
          <p className={invalid ? "status invalid-status" : "status"} role="status">{message || (dirty ? "Unsaved changes" : "Layouts save on this device only.")}</p>
        </aside>
      </section>
      <section className="room-information" aria-label="Room information">
        <div><h2>Floor plan</h2><RoomFootprint room={room} showFurniture={showFurniture} /><p>Traced area: {area.toFixed(0)} sq. ft.{room.reportedArea && ` · Facilities: ${room.reportedArea.squareFeet} sq. ft.`}</p></div>
        <div className="room-notes"><h2>About this room</h2><p>Dimensions are scaled from a floor plan. Furniture layouts are illustrative; room use and supplied furniture are not officially confirmed.</p>
          {room.attachedSpaces?.map((space) => <p key={space.roomNumber}>Attached {space.kind} {space.roomNumber} · {space.fixtures.map((fixture) => fixture.kind).join(", ")}</p>)}
          <details className="source-details"><summary>Room details and measurement notes</summary><p>{room.description}</p>{room.overlayReview === "pending" && <p>Visual source overlay review is pending.</p>}{room.roomUse?.evidence.map((evidence) => <p key={evidence}>{evidence}</p>)}<p>Ceiling and some wall heights are approximate. Closets and cabinet doors are schematic.</p>{difference !== undefined && <p>Main-room area difference: {difference.toFixed(2)} sq. ft. ({(difference / room.reportedArea!.squareFeet * 100).toFixed(2)}%).</p>}{room.attachedSpaces?.map((space) => <p key={space.roomNumber}>{space.roomNumber}: {space.tracedSquareFeet.toFixed(2)} sq. ft. traced, {space.reportedArea?.squareFeet ?? "no"} sq. ft. reported. {space.source.description}</p>)}<p>{room.sources.footprint.reference}</p><p>{room.sources.footprint.description}</p><p>{layout.notes.join(" ")}</p></details>
          <details className="source-details"><summary>Furniture sizes and sources</summary>{placedFurniture.map((item) => <p key={item.id}>{item.name}: {displayInches(item.dimensions.length)}″ × {displayInches(item.dimensions.depth)}″ × {item.dimensions.height === null ? "unknown" : `${displayInches(item.dimensions.height)}″`}. {item.specifications.map((spec) => <a key={spec.sourceId} href={furnitureSources[spec.sourceId].url}> {spec.sourceId === "hall" ? "UMD hall page" : "UMD diagram"}</a>)}</p>)}<p>Desk sources disagree; the model uses the diagram size.</p></details>
          <details className="source-details"><summary>{unavailable.length} other Facilities rooms on floor {floor} are not modeled</summary><p>These may be bedrooms, shared rooms, bathrooms, or service spaces. We show a model only after checking its plan.</p><p>{unavailable.join(" · ")}</p></details>
        </div>
      </section>
    </main>
  );
}
