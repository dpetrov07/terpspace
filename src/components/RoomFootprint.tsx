import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { furniture } from "@/data/furniture";
import { furnitureFootprint } from "@/lib/furniture-layouts";

export function RoomFootprint({ room, showFurniture = true }: { room: Room; showFurniture?: boolean }) {
  const b = roomBounds(room), padding = 0.12;
  return (
    <figure className="footprint-preview">
      <svg viewBox={`${b.centerX - b.width / 2 - padding} ${b.centerZ - b.depth / 2 - padding} ${b.width + padding * 2} ${b.depth + padding * 2}`} role="img" aria-label={`Extracted floor and openings for ${room.name}`}>
        <polygon points={room.walls.map((wall) => `${wall.start.x},${wall.start.z}`).join(" ")} fill="#e9e6de" stroke="#586267" strokeWidth={0.025} />
        {room.attachedSpaces?.map((space) => (
          <polygon key={space.roomNumber} points={space.walls.map((wall) => `${wall.start.x},${wall.start.z}`).join(" ")} fill="#d5e4e8" stroke="#586267" strokeWidth={0.025}>
            <title>{space.roomNumber} · attached {space.kind}</title>
          </polygon>
        ))}
        {showFurniture && room.defaultLayout.furniture.map((item) => {
          const r = furnitureFootprint(item), definition = furniture[item.furnitureId];
          return <rect key={item.id} x={r.x - r.width / 2} y={r.z - r.depth / 2} width={r.width} height={r.depth} fill={definition.category === "bed" ? "#b8cad8" : "#bc966f"} stroke="#665b50" strokeWidth={0.02}><title>{definition.name} · {item.id}</title></rect>;
        })}
        {room.walls.filter((w) => w.kind === "allocation").map((w) => <line key={w.id} x1={w.start.x} y1={w.start.z} x2={w.end.x} y2={w.end.z} stroke="#777" strokeDasharray="0.08 0.08" strokeWidth={0.035} />)}
        {room.attachedSpaces?.flatMap((space) => space.fixtures.map((fixture) => (
          <rect key={fixture.id} x={fixture.x - fixture.width / 2} y={fixture.z - fixture.depth / 2} width={fixture.width} height={fixture.depth} fill={fixture.kind === "shower" ? "#8cc2d3" : "#f7f5ef"} stroke="#577884" strokeWidth={0.025}>
            <title>{space.roomNumber}: {fixture.name}</title>
          </rect>
        )))}
        {room.openings.map((opening) => {
          const w = room.walls.find((wall) => wall.id === opening.wallId)!;
          const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, length = Math.hypot(dx, dz);
          const a = opening.offset - opening.width / 2, b = opening.offset + opening.width / 2;
          return <line key={opening.id} x1={w.start.x + dx * a / length} y1={w.start.z + dz * a / length} x2={w.start.x + dx * b / length} y2={w.start.z + dz * b / length} stroke={opening.kind === "door" ? "#ce6d24" : "#247cd4"} strokeWidth={0.065} />;
        })}
      </svg>
      <figcaption>Plan view · orange doors · blue windows · attached spaces shaded blue · fixture symbols and furniture are schematic</figcaption>
    </figure>
  );
}
