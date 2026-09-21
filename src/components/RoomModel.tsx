import type { Opening, Room, WallSide } from "@/data/room";
import { furniture } from "@/data/furniture";

const wallThickness = 3;
const sides: WallSide[] = ["north", "south", "east", "west"];

function Wall({ room, side }: { room: Room; side: WallSide }) {
  const { width, depth, height } = room.size;
  const length = side === "north" || side === "south" ? width : depth;
  const openings = room.openings.filter((opening) => opening.wall === side);
  const xCuts = [...new Set([-length / 2, length / 2, ...openings.flatMap((o) => [o.center - o.width / 2, o.center + o.width / 2])])].sort((a, b) => a - b);
  const yCuts = [...new Set([0, height, ...openings.flatMap((o) => [o.bottom, o.bottom + o.height])])].sort((a, b) => a - b);
  const position: [number, number, number] =
    side === "north" ? [0, 0, -depth / 2] :
    side === "south" ? [0, 0, depth / 2] :
    side === "east" ? [width / 2, 0, 0] : [-width / 2, 0, 0];
  const rotation = side === "east" || side === "west" ? Math.PI / 2 : 0;

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {xCuts.slice(0, -1).flatMap((left, xi) =>
        yCuts.slice(0, -1).map((bottom, yi) => {
          const right = xCuts[xi + 1];
          const top = yCuts[yi + 1];
          const cx = (left + right) / 2;
          const cy = (bottom + top) / 2;
          if (openings.some((o) => Math.abs(cx - o.center) < o.width / 2 && cy > o.bottom && cy < o.bottom + o.height)) return null;
          return (
            <mesh key={`${xi}-${yi}`} position={[cx, cy, 0]}>
              <boxGeometry args={[right - left, top - bottom, wallThickness]} />
              <meshStandardMaterial color="#ecebe6" transparent opacity={side === "north" ? 0.85 : side === "south" ? 0.18 : 0.35} depthWrite={false} />
            </mesh>
          );
        })
      )}
      {openings.map((opening, index) => <OpeningModel key={index} opening={opening} />)}
    </group>
  );
}

function OpeningModel({ opening }: { opening: Opening }) {
  const y = opening.bottom + opening.height / 2;
  if (opening.kind === "door") {
    return (
      <mesh position={[opening.center, y, 0]}>
        <boxGeometry args={[opening.width - 2, opening.height - 1, 1.5]} />
        <meshStandardMaterial color="#a78661" transparent opacity={0.6} depthWrite={false} />
      </mesh>
    );
  }
  return (
    <group position={[opening.center, y, 0]}>
      <mesh>
        <boxGeometry args={[opening.width, opening.height, 1]} />
        <meshStandardMaterial color="#a9d2df" transparent opacity={0.48} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 1]}>
        <boxGeometry args={[1.5, opening.height, 1]} />
        <meshStandardMaterial color="#73848b" />
      </mesh>
    </group>
  );
}

function FurnitureModel({ kind }: { kind: keyof typeof furniture }) {
  const { length, depth, height } = furniture[kind];
  if (kind === "bed") {
    return (
      <group>
        <mesh position={[0, 13, 0]}>
          <boxGeometry args={[length, 6, depth]} />
          <meshStandardMaterial color="#92765a" />
        </mesh>
        <mesh position={[0, 19, 0]}>
          <boxGeometry args={[length - 3, 6, depth - 3]} />
          <meshStandardMaterial color="#ddd9cd" />
        </mesh>
        <mesh position={[length / 2 - 1, height / 2, 0]}>
          <boxGeometry args={[2, height, depth]} />
          <meshStandardMaterial color="#917255" />
        </mesh>
      </group>
    );
  }
  if (kind === "desk") {
    return (
      <group>
        <mesh position={[0, height - 1, 0]}>
          <boxGeometry args={[length, 2, depth]} />
          <meshStandardMaterial color="#bb9167" />
        </mesh>
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
          <mesh key={`${x}-${z}`} position={[x * (length / 2 - 1), (height - 2) / 2, z * (depth / 2 - 1)]}>
            <boxGeometry args={[2, height - 2, 2]} />
            <meshStandardMaterial color="#373e43" />
          </mesh>
        )))}
      </group>
    );
  }
  return (
    <mesh position={[0, height / 2, 0]}>
      <boxGeometry args={[length, height, depth]} />
      <meshStandardMaterial color="#a67c57" />
    </mesh>
  );
}

export function RoomModel({ room }: { room: Room }) {
  return (
    <group>
      <mesh position={[0, -1, 0]}>
        <boxGeometry args={[room.size.width, 2, room.size.depth]} />
        <meshStandardMaterial color="#4a4c4e" />
      </mesh>
      {sides.map((side) => <Wall key={side} room={room} side={side} />)}
      {room.furniture.map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]}>
          <FurnitureModel kind={item.kind} />
        </group>
      ))}
    </group>
  );
}
