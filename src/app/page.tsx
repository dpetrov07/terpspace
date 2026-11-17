"use client";

import { useState } from "react";
import { RoomViewer } from "@/components/RoomViewer";
import { RoomFootprint } from "@/components/RoomFootprint";
import { furniture, furnitureSources } from "@/data/furniture";
import { layoutsByRoom, rooms } from "@/data/rooms";
import { displayInches, feetAndInches } from "@/data/units";
import { roomAreaSquareFeet, roomBounds } from "@/data/room-geometry";

export default function Home() {
  const [roomId, setRoomId] = useState(rooms[0].id);
  const [showFurniture, setShowFurniture] = useState(true);
  const [layoutId, setLayoutId] = useState("one-set");
  const definition = rooms.find((candidate) => candidate.id === roomId)!;
  const layouts = layoutsByRoom[roomId];
  const layout = layouts.find((candidate) => candidate.id === layoutId) ?? layouts[0];
  const room = { ...definition, defaultLayout: { source: layout.source, furniture: layout.furniture } };
  const pdfs = [...new Set(rooms.map((candidate) => candidate.plan?.pdf).filter(Boolean))];
  const pdfRooms = rooms.filter((candidate) => candidate.plan?.pdf === room.plan?.pdf);
  const bounds = roomBounds(room);
  const area = roomAreaSquareFeet(room);
  const difference = room.reportedArea ? area - room.reportedArea.squareFeet : undefined;
  const placedFurniture = [...new Set(room.defaultLayout.furniture.map((item) => item.furnitureId))].map((id) => furniture[id]);
  return (
    <main className="page">
      <header className="header">
        <div>
          <p className="eyebrow">UMD Dorm Room Planner · Prototype</p>
          <h1>{room.name}</h1>
          <p className="subtitle">{room.description}. Scale-based estimate; occupancy unconfirmed.</p>
        </div>
        <div className="room-size">
          <span>Outer footprint estimate</span>
          <strong>≈ {feetAndInches(bounds.width)} × {feetAndInches(bounds.depth)}</strong>
          <small>{feetAndInches(room.height)} ceiling · placeholder</small>
        </div>
      </header>
      <div className="room-controls">
        <label htmlFor="pdf-select">Floor plan</label>
        <select id="pdf-select" value={room.plan?.pdf} onChange={(event) => setRoomId(rooms.find((candidate) => candidate.plan?.pdf === event.target.value)!.id)}>
          {pdfs.map((pdf) => <option key={pdf} value={pdf}>{pdf?.replace("floor_plans/", "")}</option>)}
        </select>
        <label htmlFor="layout-select">Example layout</label>
        <select id="layout-select" value={layout.id} onChange={(event) => setLayoutId(event.target.value)}>
          {layouts.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
        </select>
        <label htmlFor="room-select">Likely bedrooms</label>
        <select id="room-select" value={room.id} onChange={(event) => setRoomId(event.target.value)}>
          {pdfRooms.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.plan?.roomNumber} — {candidate.description}</option>)}
        </select>
        <label className="furniture-toggle">
          <input type="checkbox" checked={showFurniture && room.defaultLayout.furniture.length > 0} disabled={!room.defaultLayout.furniture.length} onChange={(event) => setShowFurniture(event.target.checked)} />
          Show illustrative furniture
        </label>
      </div>
      <section className="workspace" aria-label="Room planner">
        <div className="viewer">
          <RoomViewer key={room.id} room={room} showFurniture={showFurniture} />
          <div className="viewer-hint">Drag to orbit · Right drag to pan · Scroll to zoom</div>
        </div>
        <aside className="details">
          <h2>Room-use review</h2>
          <p>Likely bedroom, based on reviewed plan evidence. Exact use, occupancy and assignment are not officially verified.</p>
          {room.overlayReview === "pending" && <p className="note">Source-vector checks passed; visual overlay review is pending for this reused candidate.</p>}
          <details className="source-details">
            <summary>Why this room is included</summary>
            {room.roomUse?.evidence.map((evidence) => <p key={evidence}>{evidence}</p>)}
          </details>
          <RoomFootprint room={room} showFurniture={showFurniture} />
          {room.attachedSpaces?.map((space) => {
            const difference = space.reportedArea ? space.tracedSquareFeet - space.reportedArea.squareFeet : undefined;
            return <section key={space.roomNumber}>
              <h2>Attached {space.kind} · {space.roomNumber}</h2>
              <p>{space.fixtures.map((fixture) => fixture.name).join(", ")}. Footprints follow plan symbols; fixture heights and appearance are schematic.</p>
              <p>Traced area: {space.tracedSquareFeet.toFixed(2)} sq. ft.{space.reportedArea && difference !== undefined && ` Facilities: ${space.reportedArea.squareFeet} sq. ft.; difference ${difference > 0 ? "+" : ""}${difference.toFixed(2)} sq. ft.`}</p>
              <p>{space.source.description}</p>
              {difference !== undefined && Math.abs(difference / space.reportedArea!.squareFeet) > 0.05 && <p className="note">Area basis or selected boundary needs review; no dimensions were changed to match the reported area.</p>}
            </section>;
          })}
          <h2>Illustrative furniture layout</h2>
          <p>Each example set contains one bed, desk and dresser. Quantities and bed settings are illustrative; occupancy and supplied furniture remain unverified.</p>
          <details className="source-details">
            <summary>Placement allowances and limitations</summary>
            {layout.notes.map((note) => <p key={note}>{note}</p>)}
          </details>
          <h2>Measurement confidence</h2>
          <p>Architectural dimensions are scale-based estimates, not verified physical measurements.</p>
          <ul className="accuracy-notes">
            <li><strong>From vectors:</strong> selected wall faces, floor outline and annotated door/window spans. Closures and room labels require manual review.</li>
            <li><strong>Wall thickness:</strong> {room.sources.wallThickness.status}. {room.sources.wallThickness.description}</li>
            <li><strong>Unknown:</strong> actual ceiling, door/window heights and sill. Retained placeholder heights are used for the outer walls and openings.</li>
            <li><strong>Unmodeled details:</strong> unknown partition heights appear only as floor lines. Allocation boundaries close the floor area without creating a wall.</li>
            {room.fixtures.length > 0 && <li><span className="storage-key" /> Amber areas mark inferred storage footprints; purpose and height are unconfirmed.</li>}
            <li><strong>Furniture:</strong> {room.defaultLayout.furniture.length ? "Available only as an illustrative arrangement; assignment and bed settings are unconfirmed." : "No furnished plan available; no furniture configuration is assumed."}</li>
          </ul>
          <details className="source-details">
            <summary>Drawing source and limitations</summary>
            <p>{room.sources.footprint.reference}</p>
            <p>{room.sources.footprint.description}</p>
            <p>{room.sources.wallThickness.description}</p>
            <p>{room.defaultLayout.source.description}</p>
          </details>
          {room.reportedArea && difference !== undefined && (
            <details className="source-details" open>
              <summary>Area cross-check · ≈ {area.toFixed(2)} sq. ft.</summary>
              <dl>
                <div><dt>Main room only</dt><dd>{area.toFixed(2)} sq. ft.</dd></div>
                <div><dt>Reported</dt><dd>{room.reportedArea.squareFeet} sq. ft.</dd></div>
                <div><dt>Difference</dt><dd>{difference > 0 ? "+" : ""}{difference.toFixed(2)} ({(difference / room.reportedArea.squareFeet * 100).toFixed(2)}%)</dd></div>
              </dl>
              <p>Area follows the selected polygon. Reported-area conventions may differ. Dimensions have not been adjusted to match the reported area.</p>
              <p>{room.reportedArea.source.description}</p>
            </details>
          )}
          {!room.reportedArea && <p className="note">Traced area: ≈ {area.toFixed(2)} sq. ft. No room-specific reported area is available for comparison.</p>}
          {placedFurniture.length > 0 && <>
          <h2>Furniture specifications</h2>
          <p>Dimensions below are length/width × depth × height, in inches. Verified means checked against UMD publications.</p>
          {placedFurniture.map((item) => (
            <details className="source-details" key={item.id}>
              <summary>{item.name} · {Object.values(item.confidence).includes("conflicting") ? "conflicting" : "published"}</summary>
              <p>Model: {displayInches(item.dimensions.length)}″ × {displayInches(item.dimensions.depth)}″ × {item.dimensions.height === null ? "unknown height" : `${displayInches(item.dimensions.height)}″`}</p>
              {item.specifications.map((spec, index) => (
                <p key={index}>
                  <a href={furnitureSources[spec.sourceId].url}>{spec.sourceId === "hall" ? "UMD webpage" : "UMD diagram, page 1"}</a>
                  {spec.dimensionsInches && `: ${spec.dimensionsInches.length}″ × ${spec.dimensionsInches.depth}″ × ${spec.dimensionsInches.height ?? "unknown"}″`}
                </p>
              ))}
              {item.notes.map((note) => <p key={note}>{note}</p>)}
            </details>
          ))}
          <p className="note">Desk sources conflict: webpage 42″ × 24″ × 53″; diagram 42″ × 26″ × 56″. The example uses the diagram. Mesh details such as panel thickness are schematic.</p>
          </>}
          <p className="note">Confirm measurements before relying on an exact fit. Other Pyon-Chen rooms may differ.</p>
        </aside>
      </section>
    </main>
  );
}
