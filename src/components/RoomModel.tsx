import type { Opening, Room, Wall } from "@/data/room";
import { furniture } from "@/data/furniture";
import { Shape, Vector2 } from "three";
import { inches } from "@/data/units";

function WallModel({ room, wall }: { room: Room; wall: Wall }) {
  if (wall.height === null) return null;
  const height = wall.height ?? room.height;
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const openings = room.openings.filter((opening) => opening.wallId === wall.id);
  const xCuts = [...new Set([0, length, ...openings.flatMap((o) => [o.offset - o.width / 2, o.offset + o.width / 2])])].sort((a, b) => a - b);
  const yCuts = [...new Set([0, height, ...openings.flatMap((o) => [o.bottom, o.bottom + o.height])])].sort((a, b) => a - b);

  return (
    <group position={[wall.start.x, 0, wall.start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      {xCuts.slice(0, -1).flatMap((left, xi) =>
        yCuts.slice(0, -1).map((bottom, yi) => {
          const right = xCuts[xi + 1], top = yCuts[yi + 1];
          const cx = (left + right) / 2, cy = (bottom + top) / 2;
          if (openings.some((o) => Math.abs(cx - o.offset) < o.width / 2 && cy > o.bottom && cy < o.bottom + o.height)) return null;
          return (
            <mesh key={`${xi}-${yi}`} position={[cx, cy, -wall.thickness / 2]}>
              <boxGeometry args={[right - left, top - bottom, wall.thickness]} />
              <meshStandardMaterial color="#ecebe6" transparent opacity={wall.id === "exterior" ? 0.85 : 0.25} depthWrite={false} />
            </mesh>
          );
        })
      )}
      {openings.map((opening) => <OpeningModel key={opening.id} opening={opening} />)}
    </group>
  );
}

function OpeningModel({ opening }: { opening: Opening }) {
  const y = opening.bottom + opening.height / 2;
  if (opening.kind === "door") {
    const leaf = opening.doorLeaf;
    const direction = leaf?.extendsTowardStart ? -1 : 1;
    const width = leaf?.width ?? opening.width - inches(2);
    const hinge = leaf?.hingeOffset ?? opening.offset - opening.width / 2;
    const angle = -direction * (leaf?.openAngleDegrees ?? 0) * Math.PI / 180;
    return (
      <group position={[hinge, 0, 0]} rotation={[0, angle, 0]}>
        <mesh position={[direction * width / 2, y, 0]}>
          <boxGeometry args={[width, opening.height - inches(1), inches(1.5)]} />
          <meshStandardMaterial color="#a78661" transparent opacity={0.6} depthWrite={false} />
        </mesh>
      </group>
    );
  }
  const innerWidth = opening.innerWidth ?? opening.width;
  return (
    <group position={[opening.offset, y, 0]}>
      <mesh>
        <boxGeometry args={[opening.width, opening.height, inches(1)]} />
        <meshStandardMaterial color="#73848b" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, inches(0.6)]}>
        <boxGeometry args={[innerWidth, opening.height, inches(0.5)]} />
        <meshStandardMaterial color="#a9d2df" transparent opacity={0.48} depthWrite={false} />
      </mesh>
    </group>
  );
}

function FurnitureModel({ kind }: { kind: keyof typeof furniture }) {
  const { length, depth, height } = furniture[kind];
  if (kind === "bed") {
    return (
      <group>
        <mesh position={[0, inches(13), 0]}>
          <boxGeometry args={[length, inches(6), depth]} />
          <meshStandardMaterial color="#92765a" />
        </mesh>
        <mesh position={[0, inches(19), 0]}>
          <boxGeometry args={[length - inches(3), inches(6), depth - inches(3)]} />
          <meshStandardMaterial color="#ddd9cd" />
        </mesh>
        <mesh position={[length / 2 - inches(1), height / 2, 0]}>
          <boxGeometry args={[inches(2), height, depth]} />
          <meshStandardMaterial color="#917255" />
        </mesh>
      </group>
    );
  }
  if (kind === "desk") {
    return (
      <group>
        <mesh position={[0, height - inches(1), 0]}>
          <boxGeometry args={[length, inches(2), depth]} />
          <meshStandardMaterial color="#bb9167" />
        </mesh>
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
          <mesh key={`${x}-${z}`} position={[x * (length / 2 - inches(1)), (height - inches(2)) / 2, z * (depth / 2 - inches(1))]}>
            <boxGeometry args={[inches(2), height - inches(2), inches(2)]} />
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
  const floor = new Shape(room.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[floor]} />
        <meshStandardMaterial color="#4a4c4e" />
      </mesh>
      {room.walls.map((wall) => <WallModel key={wall.id} room={room} wall={wall} />)}
      {room.fixtures.map((fixture) => (
        <mesh key={fixture.id} position={[fixture.x, 0.005, fixture.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[fixture.width, fixture.depth]} />
          <meshBasicMaterial color="#d9a54b" transparent opacity={0.8} />
        </mesh>
      ))}
      {room.defaultLayout.furniture.map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]}>
          <FurnitureModel kind={item.kind} />
        </group>
      ))}
    </group>
  );
}
