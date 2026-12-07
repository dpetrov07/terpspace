import type { Opening, Room, Wall } from "@/data/room";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { DataTexture, Mesh, MeshStandardMaterial, Path, RepeatWrapping, RGBAFormat, SRGBColorSpace, Shape, Vector2 } from "three";
import { floorSlabThickness, finishedFloor, inches } from "@/data/units";
import { FixtureModel } from "./FixtureModel";
import { containsPoint } from "@/lib/furniture-placement";
import { bathroomPlacement } from "./bathroom-placement";
import { BathroomFixtureModel } from "./BathroomFixtures";

const doorEdge = new MeshStandardMaterial({ color: "#776657", roughness: 0.86, transparent: true, opacity: 0.84, depthWrite: false });
const doorHardware = new MeshStandardMaterial({ color: "#777d7a", metalness: 0.72, roughness: 0.35 });
const baseboardPaint = new MeshStandardMaterial({ color: "#535657", roughness: 0.94 });
const fadedBaseboardPaint = new MeshStandardMaterial({ color: "#535657", roughness: 0.94, transparent: true, opacity: 0.08, depthWrite: false });
const bathroomFloorEdge = new MeshStandardMaterial({ color: "#dce5e3", roughness: 0.94 });
const bathroomTile = (() => {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const value = x === 0 || y === 0 ? 214 : 225;
    const index = (y * 64 + x) * 4;
    pixels.set([value, value + 5, value + 4, 255], index);
  }
  const texture = new DataTexture(pixels, 64, 64, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1.6, 1.6);
  texture.needsUpdate = true;
  return new MeshStandardMaterial({ map: texture, roughness: 0.92 });
})();

function WallModel({ room, wall, nextWall, nextFilled = false, withBaseboard = true, wallMode, opaquePaint, transparentPaint, doorPaint, boundary = room.walls }: { room: Room; wall: Wall; nextWall: Wall; nextFilled?: boolean; withBaseboard?: boolean; wallMode: "adaptive" | "transparent"; opaquePaint: MeshStandardMaterial; transparentPaint: MeshStandardMaterial; doorPaint: MeshStandardMaterial; boundary?: Wall[] }) {
  const body = useRef<Mesh>(null);
  const baseboards = useRef<Mesh[]>([]);
  const midpoint = { x: (wall.start.x + wall.end.x) / 2, z: (wall.start.z + wall.end.z) / 2 };
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const nx = -dz / length, nz = dx / length;
  const inward = containsPoint({ walls: boundary }, { x: midpoint.x + nx * inches(2), z: midpoint.z + nz * inches(2) }) ? 1 : -1;
  useFrame(({ camera }) => {
    const facing = ((camera.position.x - midpoint.x) * nx + (camera.position.z - midpoint.z) * nz) * inward < -inches(4);
    const faded = wallMode === "transparent" || facing;
    if (body.current) body.current.material = faded ? transparentPaint : opaquePaint;
    for (const baseboard of baseboards.current) baseboard.material = faded ? fadedBaseboardPaint : baseboardPaint;
  });
  if (wall.kind === "allocation") return null;
  const height = wall.height ?? room.height;
  const openings = room.openings.filter((opening) => opening.wallId === wall.id);
  const visualThickness = Math.min(wall.thickness, inches(1.25));
  const nextDx = nextWall.end.x - nextWall.start.x, nextDz = nextWall.end.z - nextWall.start.z;
  const endExtension = nextWall.kind !== "allocation" && !nextFilled && dx * nextDz - dz * nextDx > 0.0001
    ? Math.min(nextWall.thickness, inches(1.25)) : 0;
  const doors = openings.filter((opening) => opening.kind === "door" && opening.bottom === 0).sort((a, b) => a.offset - b.offset);
  const surface = new Shape();
  surface.moveTo(0, 0);
  for (const door of doors) {
    const left = door.offset - door.width / 2, right = door.offset + door.width / 2;
    surface.lineTo(left, 0);
    surface.lineTo(left, door.height);
    surface.lineTo(right, door.height);
    surface.lineTo(right, 0);
  }
  surface.lineTo(length + endExtension, 0);
  surface.lineTo(length + endExtension, height);
  surface.lineTo(0, height);
  surface.closePath();
  for (const opening of openings.filter((opening) => opening.kind !== "door" || opening.bottom > 0)) {
    const left = opening.offset - opening.width / 2, right = opening.offset + opening.width / 2;
    const hole = new Path();
    hole.moveTo(left, opening.bottom);
    hole.lineTo(left, opening.bottom + opening.height);
    hole.lineTo(right, opening.bottom + opening.height);
    hole.lineTo(right, opening.bottom);
    hole.closePath();
    surface.holes.push(hole);
  }
  const baseSegments = doors.reduce<{ left: number; right: number }[]>((segments, door) => {
    const left = door.offset - door.width / 2, right = door.offset + door.width / 2;
    const last = segments.pop()!;
    if (left > last.left) segments.push({ left: last.left, right: left });
    segments.push({ left: right, right: last.right });
    return segments;
  }, [{ left: 0, right: length + endExtension }]).filter(({ left, right }) => right > left);

  return (
    <group position={[wall.start.x, finishedFloor, wall.start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      <mesh ref={body} position={[0, 0, -visualThickness]} material={opaquePaint}>
        <extrudeGeometry args={[surface, { depth: visualThickness, bevelEnabled: false }]} />
      </mesh>
      {openings.map((opening) => <OpeningModel key={opening.id} opening={opening} wallDepth={visualThickness} doorPaint={doorPaint} />)}
      {withBaseboard && baseSegments.map(({ left, right }, index) => <mesh key={left} ref={(mesh) => { if (mesh) baseboards.current[index] = mesh; }} position={[(left + right) / 2, inches(1.5), inches(0.15)]} material={baseboardPaint}>
          <boxGeometry args={[right - left, inches(3), inches(0.3)]} />
        </mesh>)}
    </group>
  );
}

function OpeningModel({ opening, wallDepth, doorPaint }: { opening: Opening; wallDepth: number; doorPaint: MeshStandardMaterial }) {
  const y = opening.bottom + opening.height / 2;
  if (opening.kind === "door") {
    const leaf = opening.doorLeaf;
    const direction = leaf?.hingeOffset !== undefined && leaf.hingeOffset > opening.offset ? -1 : 1;
    const width = leaf?.width ?? opening.width - inches(2);
    const hinge = leaf?.hingeOffset ?? opening.offset - opening.width / 2;
    const angle = -direction * (leaf?.openAngleDegrees ?? 0) * Math.PI / 180;
    return (
      <group position={[hinge, 0, 0]} rotation={[0, angle, 0]}>
        <mesh position={[direction * width / 2, y, 0]} material={[doorEdge, doorEdge, doorEdge, doorEdge, doorPaint, doorPaint]}>
          <boxGeometry args={[width, opening.height - inches(1), inches(1.5)]} />
        </mesh>
        {[-1, 1].map((face) => <group key={face} position={[direction * (width - inches(3)), inches(36), face * inches(0.9)]}>
          <mesh material={doorHardware}><boxGeometry args={[inches(2), inches(5), inches(0.3)]} /></mesh>
          <mesh position={[-direction * inches(1.1), 0, face * inches(0.45)]} material={doorHardware}>
            <boxGeometry args={[inches(3), inches(0.5), inches(0.5)]} />
          </mesh>
        </group>)}
      </group>
    );
  }
  const jamb = Math.max(inches(0.7), (opening.width - (opening.innerWidth ?? opening.width - inches(2))) / 2);
  const glassWidth = opening.width - jamb * 2;
  const rail = Math.min(inches(1.25), opening.height / 12);
  const glassHeight = opening.height - rail * 2;
  const slats = Math.max(6, Math.min(18, Math.round(glassHeight / inches(3.5))));
  return (
    <group position={[opening.offset, y, 0]}>
      <mesh position={[0, 0, -wallDepth * 0.7]}>
        <boxGeometry args={[glassWidth, glassHeight, inches(0.2)]} />
        <meshPhysicalMaterial color="#91bbc4" roughness={0.16} metalness={0.05} transparent opacity={0.65} depthWrite={false} />
      </mesh>
      {[-1, 1].map((side) => <mesh key={side} position={[side * (opening.width - jamb) / 2, 0, -wallDepth / 2]}>
        <boxGeometry args={[jamb, opening.height, wallDepth]} />
        <meshStandardMaterial color="#d5d6d2" roughness={0.72} />
      </mesh>)}
      {[-1, 1].map((end) => <mesh key={end} position={[0, end * (opening.height - rail) / 2, -wallDepth / 2]}>
        <boxGeometry args={[glassWidth, rail, wallDepth]} />
        <meshStandardMaterial color="#d5d6d2" roughness={0.72} />
      </mesh>)}
      {Array.from({ length: slats }, (_, index) => <mesh key={index} position={[0, glassHeight / 2 - (index + 0.5) * glassHeight / slats, inches(0.14)]}>
        <boxGeometry args={[glassWidth - inches(0.3), inches(0.32), inches(0.12)]} />
        <meshStandardMaterial color="#e3e2dc" roughness={0.9} transparent opacity={0.84} depthWrite={false} />
      </mesh>)}
    </group>
  );
}

function closetWallFills(walls: Wall[]) {
  return walls.flatMap((wall, index) => {
    if (wall.height === null || wall.kind === "allocation") return [];
    const partitions: Wall[] = [];
    let nextIndex = (index + 1) % walls.length;
    while (walls[nextIndex].height === null && nextIndex !== index) {
      partitions.push(walls[nextIndex]);
      nextIndex = (nextIndex + 1) % walls.length;
    }
    const next = walls[nextIndex];
    const dx = next.start.x - wall.end.x, dz = next.start.z - wall.end.z;
    const length = Math.hypot(dx, dz);
    const parallel = (edge: Wall) => Math.abs((edge.end.x - edge.start.x) * dz - (edge.end.z - edge.start.z) * dx) < 0.0001;
    if (partitions.length !== 3 || next.kind === "allocation" || length > inches(8) || !parallel(wall) || !parallel(next)) return [];
    const thickness = Math.min(wall.thickness, inches(1.25));
    const points = [partitions[0].start, partitions[0].end, partitions[1].end, partitions[2].end];
    const xs = points.map((point) => point.x), zs = points.map((point) => point.z);
    const left = Math.min(...xs) + (dz < 0 ? -thickness : 0);
    const right = Math.max(...xs) + (dz > 0 ? thickness : 0);
    const top = Math.min(...zs) + (dx > 0 ? -thickness : 0);
    const bottom = Math.max(...zs) + (dx < 0 ? thickness : 0);
    return [{ id: `${wall.id}-closet-fill`, wallIds: partitions.map((part) => part.id), x: (left + right) / 2,
      z: (top + bottom) / 2, width: right - left, depth: bottom - top }];
  });
}

export function RoomArchitecture({ room, wallMode, surfaces }: { room: Room; wallMode: "adaptive" | "transparent"; surfaces: { floor: MeshStandardMaterial; opaqueWall: MeshStandardMaterial; transparentWall: MeshStandardMaterial; door: MeshStandardMaterial } }) {
  const floor = new Shape(room.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)));
  const closetFills = closetWallFills(room.walls);
  const filledWallIds = new Set(closetFills.flatMap((fill) => fill.wallIds));
  return <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, finishedFloor - floorSlabThickness, 0]} material={surfaces.floor}>
        <extrudeGeometry args={[floor, { depth: floorSlabThickness, bevelEnabled: false }]} />

      </mesh>
      {room.walls.map((wall, index) => filledWallIds.has(wall.id) ? null : <WallModel key={wall.id} room={room} wall={wall} nextWall={room.walls[(index + 1) % room.walls.length]} nextFilled={filledWallIds.has(room.walls[(index + 1) % room.walls.length].id)} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} />)}
      {closetFills.map((fill) => <mesh key={fill.id} position={[fill.x, room.height / 2, fill.z]} material={surfaces.opaqueWall}>
        <boxGeometry args={[fill.width, room.height, fill.depth]} />
      </mesh>)}
      {room.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
      {room.attachedSpaces?.map((space) => {
        const bathroom = space.kind === "bathroom" ? bathroomPlacement(space) : null;
        return <group key={space.roomNumber}>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, finishedFloor - floorSlabThickness, 0]} material={bathroom ? [bathroomTile, bathroomFloorEdge] : undefined}>
            <extrudeGeometry args={[new Shape(space.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z))), { depth: floorSlabThickness, bevelEnabled: false }]} />
            {!bathroom && <meshStandardMaterial color="#c9d8db" />}
          </mesh>
          {space.walls.map((wall, index) => <WallModel key={wall.id} room={room} wall={wall} nextWall={space.walls[(index + 1) % space.walls.length]} withBaseboard={space.kind !== "bathroom"} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} boundary={space.walls} />)}
          {bathroom?.partition && <mesh position={[bathroom.partition.x, finishedFloor + room.height / 2, bathroom.partition.z]}>
            <boxGeometry args={[bathroom.partition.width, room.height, bathroom.partition.depth]} />
            <meshPhysicalMaterial color="#b9ced0" roughness={0.22} metalness={0.05} transparent opacity={0.42} depthWrite={false} />
          </mesh>}
          {bathroom?.partition && <mesh position={[
            bathroom.partition.x + (bathroom.partition.width > bathroom.partition.depth ? (bathroom.fixtures.find((fixture) => fixture.kind === "shower")?.front === "x+" ? 1 : -1) * (bathroom.partition.width / 2 - inches(0.12)) : 0),
            finishedFloor + room.height / 2,
            bathroom.partition.z + (bathroom.partition.depth > bathroom.partition.width ? (bathroom.fixtures.find((fixture) => fixture.kind === "shower")?.front === "z+" ? 1 : -1) * (bathroom.partition.depth / 2 - inches(0.12)) : 0),
          ]}>
            <boxGeometry args={[bathroom.partition.width > bathroom.partition.depth ? inches(0.25) : bathroom.partition.width, room.height, bathroom.partition.depth > bathroom.partition.width ? inches(0.25) : bathroom.partition.depth]} />
            <meshStandardMaterial color="#a9b8b9" metalness={0.5} roughness={0.45} />
          </mesh>}
          {bathroom?.fixtures.map((fixture) => <BathroomFixtureModel key={fixture.kind} fixture={fixture} />)}
          {!bathroom && space.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
        </group>;
      })}
  </group>;
}
