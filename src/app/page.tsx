import { RoomViewer } from "@/components/RoomViewer";
import { furniture } from "@/data/furniture";
import { pyonChenDouble } from "@/data/pyon-chen-double";

function feetAndInches(inches: number) {
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}

export default function Home() {
  const room = pyonChenDouble;
  return (
    <main className="page">
      <header className="header">
        <div>
          <p className="eyebrow">UMD Dorm Room Planner · Prototype</p>
          <h1>{room.name}</h1>
          <p className="subtitle">A scaled layout based on a temporary room footprint.</p>
        </div>
        <div className="room-size">
          <span>Room size estimate</span>
          <strong>{feetAndInches(room.size.width)} × {feetAndInches(room.size.depth)}</strong>
          <small>{feetAndInches(room.size.height)} ceiling</small>
        </div>
      </header>
      <section className="workspace" aria-label="Room planner">
        <div className="viewer">
          <RoomViewer room={room} />
          <div className="viewer-hint">Drag to orbit · Right drag to pan · Scroll to zoom</div>
        </div>
        <aside className="details">
          <h2>Furniture footprints</h2>
          <p>Dimensions are in inches and shown at the same scale as the room.</p>
          <dl>
            {Object.entries(furniture).map(([kind, item]) => (
              <div key={kind}>
                <dt>{item.name}</dt>
                <dd>{item.length}″ × {item.depth}″</dd>
              </div>
            ))}
          </dl>
          <p className="note">Room, door, window, and furniture heights and placements are provisional. Bed, desk, and dresser footprints use the supplied UMD dimensions.</p>
        </aside>
      </section>
    </main>
  );
}
