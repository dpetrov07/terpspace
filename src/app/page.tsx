import { RoomViewer } from "@/components/RoomViewer";
import { furniture } from "@/data/furniture";
import { pyonChenDouble } from "@/data/pyon-chen-double";
import { displayInches, feetAndInches } from "@/data/units";
import { roomAreaSquareFeet, roomBounds } from "@/data/room-geometry";

export default function Home() {
  const room = pyonChenDouble;
  const bounds = roomBounds(room);
  const area = roomAreaSquareFeet(room);
  const difference = room.reportedArea ? area - room.reportedArea.squareFeet : undefined;
  return (
    <main className="page">
      <header className="header">
        <div>
          <p className="eyebrow">UMD Dorm Room Planner · Prototype</p>
          <h1>{room.name}</h1>
          <p className="subtitle">Estimated from PDF vectors and the scale bar. Occupancy unconfirmed; furniture illustrative.</p>
        </div>
        <div className="room-size">
          <span>Outer footprint estimate</span>
          <strong>≈ {feetAndInches(bounds.width)} × {feetAndInches(bounds.depth)}</strong>
          <small>{feetAndInches(room.height)} ceiling · placeholder</small>
        </div>
      </header>
      <section className="workspace" aria-label="Room planner">
        <div className="viewer">
          <RoomViewer room={room} />
          <div className="viewer-hint">Drag to orbit · Right drag to pan · Scroll to zoom</div>
        </div>
        <aside className="details">
          <h2>Measurement confidence</h2>
          <p>Architectural dimensions are scale-based estimates, not verified physical measurements.</p>
          <ul className="accuracy-notes">
            <li><strong>From vectors:</strong> floor outline including partition notches, wall thicknesses, door/window spans and inward door swing.</li>
            <li><strong>Unknown:</strong> actual ceiling, door/window heights and sill. Retained placeholder heights are used for the outer walls and openings.</li>
            <li><span className="storage-key" /> Amber areas mark apparent storage footprints. Purpose and heights are unconfirmed; storage partitions are not extruded.</li>
            <li><strong>Illustrative:</strong> furniture dimensions and the two-person arrangement are unverified for this room.</li>
          </ul>
          <details className="source-details">
            <summary>Drawing source and limitations</summary>
            <p>{room.sources.footprint.reference}</p>
            <p>{room.sources.footprint.description}</p>
            <p>{room.sources.wallThickness.description}</p>
            <p>{room.defaultLayout.source.description}</p>
          </details>
          {room.reportedArea && difference !== undefined && (
            <details className="source-details">
              <summary>Area cross-check · ≈ {area.toFixed(2)} sq. ft.</summary>
              <dl>
                <div><dt>Traced floor</dt><dd>{area.toFixed(2)} sq. ft.</dd></div>
                <div><dt>Reported</dt><dd>{room.reportedArea.squareFeet} sq. ft.</dd></div>
                <div><dt>Difference</dt><dd>{difference > 0 ? "+" : ""}{difference.toFixed(2)} ({(difference / room.reportedArea.squareFeet * 100).toFixed(2)}%)</dd></div>
              </dl>
              <p>Traced area excludes the drawn partition strips and includes apparent storage areas. Dimensions have not been adjusted to match the reported area.</p>
              <p>{room.reportedArea.source.description}</p>
            </details>
          )}
          <h2>Furniture footprints</h2>
          <p>Prototype dimensions in inches, shown at room scale. These are not verified by the plans.</p>
          <dl>
            {Object.entries(furniture).map(([kind, item]) => (
              <div key={kind}>
                <dt>{item.name}</dt>
                <dd>{displayInches(item.length)}″ × {displayInches(item.depth)}″</dd>
              </div>
            ))}
          </dl>
          <p className="note">Confirm measurements before relying on an exact fit. Other Pyon-Chen rooms may differ.</p>
        </aside>
      </section>
    </main>
  );
}
