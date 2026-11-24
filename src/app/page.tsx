"use client";

import { useState } from "react";
import { RoomViewer } from "@/components/RoomViewer";
import { RoomFootprint } from "@/components/RoomFootprint";
import { furniture, furnitureSources } from "@/data/furniture";
import { layoutsByRoom, rooms } from "@/data/rooms";
import facilities from "../../floor_plans/pyon-chen-facilities-areas.json";
import { displayInches, feetAndInches } from "@/data/units";
import { roomAreaSquareFeet, roomBounds } from "@/data/room-geometry";
import { canPlaceFurniture, rotatedPlacement } from "@/lib/furniture-layouts";
import type { FurniturePlacement } from "@/data/room";

const areas: Record<string, number> = facilities.squareFeetByRoom;

export default function Home() {
  const [roomId, setRoomId] = useState(rooms[0].id);
  const [showFurniture, setShowFurniture] = useState(true);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const definition = rooms.find((candidate) => candidate.id === roomId)!;
  const layouts = layoutsByRoom[roomId];
  const layout = layouts.find((candidate) => candidate.id === layoutId) ?? layouts[0];
  const editKey = `${roomId}/${layout.id}`;
  const [edit, setEdit] = useState<{ key: string; furniture: FurniturePlacement[]; selected: string | null; message: string } | null>(null);
  const placements = edit?.key === editKey ? edit.furniture : layout.furniture;
  const selected = edit?.key === editKey ? edit.selected : null;
  const message = edit?.key === editKey ? edit.message : "";
  const room = { ...definition, defaultLayout: { source: layout.source, furniture: placements } };
  const floor = room.plan!.roomNumber[0];
  const floorRooms = rooms.filter((candidate) => candidate.plan?.roomNumber.startsWith(floor)).sort((a, b) => a.plan!.roomNumber.localeCompare(b.plan!.roomNumber));
  const roomGroups = [...new Set(floorRooms.map((candidate) => candidate.plan!.roomNumber.slice(0, 2)))];
  const modeled = new Set(rooms.map((candidate) => candidate.plan?.roomNumber));
  const unavailable = Object.keys(areas).filter((number) => number.startsWith(floor) && !modeled.has(number));
  const bounds = roomBounds(room);
  const area = roomAreaSquareFeet(room);
  const difference = room.reportedArea ? area - room.reportedArea.squareFeet : undefined;
  const placedFurniture = [...new Set(placements.map((item) => item.furnitureId))].map((id) => furniture[id]);
  function changeRoom(id: string) { setRoomId(id); setLayoutId(null); }
  function select(id: string | null) { setEdit({ key: editKey, furniture: placements, selected: id, message: "" }); }
  function move(item: FurniturePlacement) {
    if (!canPlaceFurniture(room, placements, item)) { setEdit({ key: editKey, furniture: placements, selected: item.id, message: "That spot is blocked." }); return; }
    setEdit({ key: editKey, furniture: placements.map((current) => current.id === item.id ? item : current), selected: item.id, message: "" });
  }
  function rotate(degrees: number) {
    const item = placements.find((current) => current.id === selected);
    if (!item) return;
    const next = rotatedPlacement(room, placements, item, degrees);
    if (next) setEdit({ key: editKey, furniture: placements.map((current) => current.id === item.id ? next : current), selected: item.id, message: next.x !== item.x || next.z !== item.z ? "Moved slightly to make room for the turn." : "" });
    else setEdit({ key: editKey, furniture: placements, selected: item.id, message: "No space to turn here. Drag it to a clearer spot." });
  }
  return (
    <main className="page">
      <header className="header">
        <div>
          <p className="eyebrow">Pyon-Chen Hall</p>
          <h1>Room {room.plan?.roomNumber}</h1>
          <p className="subtitle">Floor {floor} · Plan-based model · Room use not officially confirmed</p>
        </div>
        <div className="room-size"><span>Approximate footprint</span><strong>{feetAndInches(bounds.width)} × {feetAndInches(bounds.depth)}</strong></div>
      </header>
      <div className="room-controls">
        <label htmlFor="floor-select">Floor</label>
        <select id="floor-select" value={floor} onChange={(event) => changeRoom(rooms.filter((candidate) => candidate.plan?.roomNumber.startsWith(event.target.value)).sort((a, b) => a.plan!.roomNumber.localeCompare(b.plan!.roomNumber))[0].id)}>
          {"123456".split("").map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <label htmlFor="room-select">Room</label>
        <select id="room-select" value={roomId} onChange={(event) => changeRoom(event.target.value)}>
          {roomGroups.map((group) => <optgroup key={group} label={`${group}00–${group}99`}>
            {floorRooms.filter((candidate) => candidate.plan!.roomNumber.startsWith(group)).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.plan?.roomNumber}</option>)}
          </optgroup>)}
        </select>
        <span className="room-count">{floorRooms.length} modeled on this floor</span>
        <label htmlFor="layout-select">Starting layout</label>
        <select id="layout-select" value={layout.id} onChange={(event) => setLayoutId(event.target.value)}>
          {layouts.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name.replace(" · illustrative", "")}</option>)}
        </select>
        <label className="furniture-toggle"><input type="checkbox" checked={showFurniture} onChange={(event) => setShowFurniture(event.target.checked)} />Furniture</label>
        <button type="button" onClick={() => rotate(-90)} disabled={!selected || !showFurniture} aria-label="Rotate selected furniture left 90 degrees">↶ Rotate left</button>
        <button type="button" onClick={() => rotate(90)} disabled={!selected || !showFurniture} aria-label="Rotate selected furniture right 90 degrees">Rotate right ↷</button>
        <button type="button" onClick={() => setEdit({ key: editKey, furniture: layout.furniture, selected: null, message: "Layout reset." })}>Reset</button>
      </div>
      <div className="room-availability"><details><summary>{unavailable.length} other Facilities rooms on floor {floor} are not modeled</summary><p>These may be bedrooms, shared rooms, bathrooms, or service spaces. We show a model only after checking its plan.</p><p>{unavailable.join(" · ")}</p></details></div>
      <section className="workspace" aria-label="Room planner">
        <div className="viewer">
          <RoomViewer key={editKey} room={room} showFurniture={showFurniture} selectedId={selected} onSelect={select} onMove={move} />
          <div className="viewer-hint">Drag furniture to move · Drag empty space to orbit · Right drag to pan</div>
        </div>
        <aside className="details">
          <p>{selected ? `${furniture[placements.find((item) => item.id === selected)!.furnitureId].name} selected. Drag it or use Rotate.` : "Select furniture to rearrange it."} {message}</p>
          <RoomFootprint room={room} showFurniture={showFurniture} />
          <p>Traced room area: {area.toFixed(0)} sq. ft.{room.reportedArea && ` · Facilities: ${room.reportedArea.squareFeet} sq. ft.`}</p>
          {room.attachedSpaces?.map((space) => <p key={space.roomNumber}>Attached {space.kind} {space.roomNumber} · {space.fixtures.map((fixture) => fixture.kind).join(", ")}</p>)}
          <details className="source-details"><summary>Room details and measurement notes</summary>
            <p>{room.description}</p>
            {room.overlayReview === "pending" && <p>Visual source overlay review is pending.</p>}
            {room.roomUse?.evidence.map((evidence) => <p key={evidence}>{evidence}</p>)}
            <p>Dimensions come from a scaled floor plan; ceiling and some wall heights are approximate. Closets and cabinet doors are schematic.</p>
            {difference !== undefined && <p>Main-room area difference: {difference.toFixed(2)} sq. ft. ({(difference / room.reportedArea!.squareFeet * 100).toFixed(2)}%).</p>}
            {room.attachedSpaces?.map((space) => <p key={space.roomNumber}>{space.roomNumber}: {space.tracedSquareFeet.toFixed(2)} sq. ft. traced, {space.reportedArea?.squareFeet ?? "no"} sq. ft. reported. {space.source.description}</p>)}
            <p>{room.sources.footprint.reference}</p>
            <p>{room.sources.footprint.description}</p>
            <p>{layout.notes.join(" ")}</p>
          </details>
          <details className="source-details"><summary>Furniture sizes and sources</summary>
            {placedFurniture.map((item) => <p key={item.id}>{item.name}: {displayInches(item.dimensions.length)}″ × {displayInches(item.dimensions.depth)}″ × {item.dimensions.height === null ? "unknown" : `${displayInches(item.dimensions.height)}″`}. {item.specifications.map((spec) => <a key={spec.sourceId} href={furnitureSources[spec.sourceId].url}> {spec.sourceId === "hall" ? "UMD hall page" : "UMD diagram"}</a>)}</p>)}
            <p>Desk sources disagree; the model uses the diagram size.</p>
          </details>
        </aside>
      </section>
    </main>
  );
}
