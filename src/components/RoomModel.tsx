import type { FixtureFootprint, Opening, Room, Wall } from "@/data/room";
import type { FurniturePlacement } from "@/data/room";
import type { ThreeEvent } from "@react-three/fiber";
import { furniture, type FurnitureId } from "@/data/furniture";
import { BoxGeometry, Shape, Vector2 } from "three";
import { inches } from "@/data/units";

function WallModel({ room, wall }: { room: Room; wall: Wall }) {
  if (wall.kind === "allocation") return null;
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  if (wall.height === null) return (
    <group position={[wall.start.x, 0, wall.start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      <mesh position={[length / 2, inches(72) / 2, -wall.thickness / 2]}>
        <boxGeometry args={[length, inches(72), wall.thickness]} />
        <meshStandardMaterial color="#d9cfbb" transparent opacity={0.72} />
      </mesh>
    </group>
  );
  const height = wall.height ?? room.height;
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
              <meshStandardMaterial color="#f3f1e9" roughness={0.92} transparent opacity={wall.id === "exterior" ? 0.85 : 0.52} depthWrite={false} />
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
          <meshStandardMaterial color="#9b704c" roughness={0.8} transparent opacity={0.72} depthWrite={false} />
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

function FurnitureModel({ furnitureId }: { furnitureId: FurnitureId }) {
  const item = furniture[furnitureId];
  const { length, depth, height } = item.dimensions;
  const trim = inches(2); // Schematic timber/panel thickness, not a published measurement.
  if (item.category === "bed" && height !== null && item.measurements.supportHeight !== undefined) {
    const support = item.measurements.supportHeight;
    const mattress = item.mattressId ? furniture[item.mattressId as FurnitureId] : undefined;
    const mattressThickness = item.measurements.illustratedMattressThickness;
    return (
      <group>
        <mesh position={[0, support - trim / 2, 0]}>
          <boxGeometry args={[length - trim * 2, trim, depth - trim * 2]} />
          <meshStandardMaterial color="#92765a" />
        </mesh>
        {[-1, 1].flatMap((end) => [-1, 1].map((side) => {
          const postHeight = end === 1 ? height : item.measurements.footboardHeight ?? height;
          return (
            <mesh key={`${end}-${side}`} position={[end * (length / 2 - trim / 2), postHeight / 2, side * (depth / 2 - trim / 2)]}>
              <boxGeometry args={[trim, postHeight, trim]} />
              <meshStandardMaterial color="#917255" />
            </mesh>
          );
        }))}
        {mattress && mattressThickness !== undefined && (
          <>
            <mesh position={[0, support + mattressThickness / 2, 0]}>
              <boxGeometry args={[mattress.dimensions.length, mattressThickness, mattress.dimensions.depth]} />
              <meshStandardMaterial color="#d9e2e8" />
            </mesh>
            <mesh position={[-length * 0.32, support + mattressThickness + inches(1), 0]}>
              <boxGeometry args={[inches(14), inches(2), depth * 0.7]} />
              <meshStandardMaterial color="#f7f5ef" />
            </mesh>
          </>
        )}
      </group>
    );
  }
  if (item.category === "desk" && height !== null && item.measurements.worktopHeight !== undefined && item.measurements.hutchHeight !== undefined && item.measurements.hutchDepth !== undefined) {
    const worktop = item.measurements.worktopHeight;
    const hutchHeight = item.measurements.hutchHeight;
    const hutchDepth = item.measurements.hutchDepth;
    return (
      <group>
        <mesh position={[0, worktop - trim / 2, 0]}>
          <boxGeometry args={[length, trim, depth]} />
          <meshStandardMaterial color="#bb9167" />
        </mesh>
        {[-1, 1].flatMap((side) => [-1, 1].map((end) => <mesh key={`${side}-${end}`} position={[side * (length / 2 - trim / 2), (worktop - trim) / 2, end * (depth / 2 - trim / 2)]}>
          <boxGeometry args={[trim, worktop - trim, trim]} />
          <meshStandardMaterial color="#a67c57" />
        </mesh>))}
        <mesh position={[0, worktop - inches(7), -depth / 2 + trim / 2]}>
          <boxGeometry args={[length - trim * 2, inches(12), trim]} />
          <meshStandardMaterial color="#a67c57" />
        </mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * (length / 2 - trim / 2), worktop + hutchHeight / 2, -depth / 2 + hutchDepth / 2]}>
          <boxGeometry args={[trim, hutchHeight, hutchDepth]} />
          <meshStandardMaterial color="#a67c57" />
        </mesh>)}
        <mesh position={[0, worktop + hutchHeight / 2, -depth / 2 + trim / 2]}>
          <boxGeometry args={[length - trim * 2, hutchHeight, trim]} />
          <meshStandardMaterial color="#a67c57" />
        </mesh>
        <mesh position={[0, height - trim / 2, -depth / 2 + hutchDepth / 2]}>
          <boxGeometry args={[length, trim, hutchDepth]} />
          <meshStandardMaterial color="#bb9167" />
        </mesh>
        <mesh position={[0, worktop + inches(10), -depth / 2 + hutchDepth / 2]}>
          <boxGeometry args={[length - trim * 2, inches(1), hutchDepth]} />
          <meshStandardMaterial color="#a67c57" />
        </mesh>
      </group>
    );
  }
  if (item.category === "dresser" && height !== null) return (
    <group>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[length, height, depth]} />
        <meshStandardMaterial color="#9d7755" />
      </mesh>
      <mesh position={[0, height - inches(0.5), 0]}>
        <boxGeometry args={[length, inches(1), depth]} />
        <meshStandardMaterial color="#b58d68" />
      </mesh>
      {[0, 1, 2, 3].map((row) => <group key={row} position={[0, height * (row + 0.5) / 4, depth / 2 + 0.003]}>
        <mesh><boxGeometry args={[length - inches(2), height / 4 - inches(1), inches(0.3)]} /><meshStandardMaterial color="#bd9870" /></mesh>
        <mesh position={[0, 0, inches(0.2)]}><boxGeometry args={[inches(5), inches(0.5), inches(0.4)]} /><meshStandardMaterial color="#55585a" /></mesh>
      </group>)}
    </group>
  );
  if (height === null) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[length, depth]} />
        <meshStandardMaterial color="#ddd9cd" />
      </mesh>
    );
  }
  return (
    <mesh position={[0, height / 2, 0]}>
      <boxGeometry args={[length, height, depth]} />
      <meshStandardMaterial color="#a67c57" wireframe={item.category === "bunk-bed"} />
    </mesh>
  );
}

function FixtureModel({ fixture, room }: { fixture: FixtureFootprint; room: Room }) {
  if (!fixture.kind) {
    const centerZ = (Math.min(...room.walls.map((wall) => wall.start.z)) + Math.max(...room.walls.map((wall) => wall.start.z))) / 2;
    const front = fixture.front ?? (fixture.z > centerZ ? "z-" : "z+");
    const sideways = front.startsWith("x"), width = sideways ? fixture.depth : fixture.width, depth = sideways ? fixture.width : fixture.depth;
    const angle = { "z-": 0, "z+": Math.PI, "x-": Math.PI / 2, "x+": -Math.PI / 2 }[front];
    return <group position={[fixture.x, 0, fixture.z]} rotation={[0, angle, 0]}>
      <mesh position={[0, inches(36), 0]}><boxGeometry args={[width, inches(72), depth]} /><meshStandardMaterial color="#b7a280" /></mesh>
      <mesh position={[0, inches(70), 0]}><boxGeometry args={[width + inches(1), inches(2), depth + inches(1)]} /><meshStandardMaterial color="#80684d" /></mesh>
      {[-1, 1].map((side) => <group key={side} position={[side * width / 4, inches(36), -(depth / 2 + inches(0.3))]}>
        <mesh><boxGeometry args={[width / 2 - inches(0.5), inches(68), inches(0.6)]} /><meshStandardMaterial color="#cdb994" /></mesh>
        <mesh position={[0, inches(12), -inches(0.35)]}><boxGeometry args={[width / 2 - inches(3), inches(0.6), inches(0.3)]} /><meshStandardMaterial color="#9b815c" /></mesh>
        <mesh position={[0, -inches(12), -inches(0.35)]}><boxGeometry args={[width / 2 - inches(3), inches(0.6), inches(0.3)]} /><meshStandardMaterial color="#9b815c" /></mesh>
        <mesh position={[-side * width / 8, 0, -inches(0.5)]}><boxGeometry args={[inches(0.5), inches(5), inches(0.5)]} /><meshStandardMaterial color="#55514a" /></mesh>
      </group>)}
    </group>;
  }
  return (
    <group position={[fixture.x, 0.015, fixture.z]}>
      {fixture.kind === "toilet" ? <mesh scale={[fixture.width / 2, 0.015, fixture.depth / 2]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial color="#f5f3ec" />
      </mesh> : <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[fixture.width, fixture.depth]} />
        <meshBasicMaterial color={fixture.kind === "shower" ? "#a9d2df" : "#f5f3ec"} />
      </mesh>}
      {fixture.kind !== "shower" && <mesh position={[0, 0.018, 0]} scale={[fixture.width * 0.34, 0.018, fixture.depth * 0.3]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial color="#9bc7d7" />
      </mesh>}
    </group>
  );
}

export function RoomModel({ room, showFurniture = true, selectedId, invalidId = null, onFurnitureDown, onFurnitureMove, onFurnitureUp }: { room: Room; showFurniture?: boolean; selectedId: string | null; invalidId?: string | null; onFurnitureDown: (event: ThreeEvent<PointerEvent>, item: FurniturePlacement) => void; onFurnitureMove: (event: ThreeEvent<PointerEvent>, item: FurniturePlacement) => void; onFurnitureUp: (event: ThreeEvent<PointerEvent>) => void }) {
  const floor = new Shape(room.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[floor]} />
        <meshStandardMaterial color="#858f94" roughness={0.9} />
      </mesh>
      {room.walls.map((wall) => <WallModel key={wall.id} room={room} wall={wall} />)}
      {room.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
      {room.attachedSpaces?.map((space) => (
        <group key={space.roomNumber}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <shapeGeometry args={[new Shape(space.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)))]} />
            <meshStandardMaterial color="#c9d8db" />
          </mesh>
          {space.walls.map((wall) => <WallModel key={wall.id} room={room} wall={wall} />)}
          {space.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
        </group>
      ))}
      {showFurniture && room.defaultLayout.furniture.map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]} onPointerDown={(event) => onFurnitureDown(event, item)} onPointerMove={(event) => onFurnitureMove(event, item)} onPointerUp={onFurnitureUp} onPointerCancel={onFurnitureUp}>
          {selectedId === item.id && <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[furniture[item.furnitureId].dimensions.length + inches(2), furniture[item.furnitureId].dimensions.depth + inches(2)]} />
            <meshBasicMaterial color={invalidId === item.id ? "#e02d3e" : "#9c70db"} transparent opacity={invalidId === item.id ? 0.8 : 0.22} depthWrite={false} />
          </mesh>}
          <FurnitureModel furnitureId={item.furnitureId} />
          {selectedId === item.id && invalidId !== item.id && <lineSegments position={[0, (furniture[item.furnitureId].dimensions.height ?? inches(30)) / 2, 0]}>
            <edgesGeometry args={[new BoxGeometry(furniture[item.furnitureId].dimensions.length + inches(1), furniture[item.furnitureId].dimensions.height ?? inches(30), furniture[item.furnitureId].dimensions.depth + inches(1))]} />
            <lineBasicMaterial color="#9c70db" transparent opacity={0.7} depthTest={false} />
          </lineSegments>}
          {invalidId === item.id && <mesh position={[0, (furniture[item.furnitureId].dimensions.height ?? inches(30)) / 2, 0]}>
            <boxGeometry args={[furniture[item.furnitureId].dimensions.length + inches(1), furniture[item.furnitureId].dimensions.height ?? inches(30), furniture[item.furnitureId].dimensions.depth + inches(1)]} />
            <meshBasicMaterial color="#d91f32" wireframe depthTest={false} />
          </mesh>}
        </group>
      ))}
    </group>
  );
}
