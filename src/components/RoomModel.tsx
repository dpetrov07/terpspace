import type { FixtureFootprint, Opening, Room, Wall } from "@/data/room";
import type { FurniturePlacement } from "@/data/room";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { furniture, type FurnitureId } from "@/data/furniture";
import { RoundedBox, useTexture } from "@react-three/drei";
import { useMemo, useRef } from "react";
import { BoxGeometry, Mesh, MeshStandardMaterial, Path, RepeatWrapping, Shape, SRGBColorSpace, Vector2 } from "three";
import { inches } from "@/data/units";
import { closetFront } from "@/lib/furniture-layouts";

function WallModel({ room, wall, nextWall, nextFilled = false, wallMode, opaquePaint, transparentPaint, boundary = room.walls }: { room: Room; wall: Wall; nextWall: Wall; nextFilled?: boolean; wallMode: "adaptive" | "transparent"; opaquePaint: MeshStandardMaterial; transparentPaint: MeshStandardMaterial; boundary?: Wall[] }) {
  const body = useRef<Mesh>(null);
  const midpoint = { x: (wall.start.x + wall.end.x) / 2, z: (wall.start.z + wall.end.z) / 2 };
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const nx = -dz / length, nz = dx / length;
  const inward = insideRoom({ walls: boundary }, midpoint.x + nx * inches(2), midpoint.z + nz * inches(2)) ? 1 : -1;
  useFrame(({ camera }) => {
    const facing = ((camera.position.x - midpoint.x) * nx + (camera.position.z - midpoint.z) * nz) * inward < -inches(4);
    if (body.current) body.current.material = wallMode === "transparent" || facing ? transparentPaint : opaquePaint;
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
    <group position={[wall.start.x, 0, wall.start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      <mesh ref={body} position={[0, 0, -visualThickness]} material={opaquePaint}>
        <extrudeGeometry args={[surface, { depth: visualThickness, bevelEnabled: false }]} />
      </mesh>
      {openings.map((opening) => <OpeningModel key={opening.id} opening={opening} wallDepth={visualThickness} />)}
      {baseSegments.map(({ left, right }) => <mesh key={left} position={[(left + right) / 2, inches(1.5), inches(0.15)]}>
          <boxGeometry args={[right - left, inches(3), inches(0.3)]} />
          <meshStandardMaterial color="#535657" roughness={0.94} />
        </mesh>)}
    </group>
  );
}

function OpeningModel({ opening, wallDepth }: { opening: Opening; wallDepth: number }) {
  const y = opening.bottom + opening.height / 2;
  if (opening.kind === "door") {
    const leaf = opening.doorLeaf;
    const direction = leaf?.hingeOffset !== undefined && leaf.hingeOffset > opening.offset ? -1 : 1;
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

type WoodMaterials = { light: MeshStandardMaterial; warm: MeshStandardMaterial; upright: MeshStandardMaterial; metal: MeshStandardMaterial };

function FurnitureModel({ furnitureId, wood }: { furnitureId: FurnitureId; wood: WoodMaterials }) {
  const item = furniture[furnitureId];
  const { length, depth, height } = item.dimensions;
  const trim = inches(2); // Schematic timber/panel thickness, not a published measurement.
  if (item.category === "bunk-bed" && height !== null) {
    return <group>
      {[-1, 1].flatMap((end) => [-1, 1].map((side) => <mesh castShadow receiveShadow key={`${end}-${side}`} position={[end * (length / 2 - trim / 2), height / 2, side * (depth / 2 - trim / 2)]} material={wood.upright}>
        <boxGeometry args={[trim, height, trim]} />
      </mesh>))}
      {[height * 0.2, height * 0.7].map((level) => <group key={level}>
        <mesh castShadow receiveShadow position={[0, level, 0]} material={wood.light}><boxGeometry args={[length - trim * 2, inches(1.5), depth - trim * 2]} /></mesh>
        {[-1, 1].map((side) => <mesh castShadow receiveShadow key={side} position={[0, level, side * (depth / 2 - trim / 2)]} material={wood.metal}><boxGeometry args={[length - trim * 2, inches(2), inches(1.2)]} /></mesh>)}
      </group>)}
      {[-1, 1].map((end) => <mesh castShadow receiveShadow key={end} position={[end * (length / 2 - trim / 2), height - inches(5), 0]} material={wood.metal}><boxGeometry args={[inches(1.2), inches(1.5), depth - trim * 2]} /></mesh>)}
    </group>;
  }
  if (item.category === "bed" && height !== null && item.measurements.supportHeight !== undefined) {
    const support = item.measurements.supportHeight;
    const mattress = item.mattressId ? furniture[item.mattressId as FurnitureId] : undefined;
    const mattressThickness = item.measurements.illustratedMattressThickness;
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, support - trim / 2, 0]} material={wood.light}>
          <boxGeometry args={[length - trim * 2, trim, depth - trim * 2]} />

        </mesh>
        {[-1, 1].flatMap((end) => [-1, 1].map((side) => {
          const postHeight = end === 1 ? height : item.measurements.footboardHeight ?? height;
          return (
            <mesh castShadow receiveShadow key={`${end}-${side}`} position={[end * (length / 2 - trim / 2), postHeight / 2, side * (depth / 2 - trim / 2)]} material={wood.upright}>
              <boxGeometry args={[trim, postHeight, trim]} />

            </mesh>
          );
        }))}
        {[-1, 1].map((side) => <mesh castShadow receiveShadow key={side} position={[0, support - inches(2), side * (depth / 2 - trim / 2)]} material={wood.metal}>
          <boxGeometry args={[length - trim * 2, inches(1.5), inches(1.2)]} />
        </mesh>)}
        {[-1, 1].map((end) => <mesh castShadow receiveShadow key={end} position={[end * (length / 2 - trim / 2), height - inches(7), 0]} material={wood.metal}>
          <boxGeometry args={[inches(1.2), inches(1.5), depth - trim * 2]} />
        </mesh>)}
        {mattress && mattressThickness !== undefined && (
          <RoundedBox castShadow receiveShadow args={[mattress.dimensions.length, mattressThickness, mattress.dimensions.depth]} radius={inches(0.6)} smoothness={2} position={[0, support + mattressThickness / 2, 0]}>
            <meshPhysicalMaterial color="#dcd7ce" roughness={1} sheen={0.25} sheenRoughness={0.95} />
          </RoundedBox>
        )}
      </group>
    );
  }
  if (item.category === "desk" && height !== null && item.measurements.worktopHeight !== undefined && item.measurements.hutchHeight !== undefined && item.measurements.hutchDepth !== undefined) {
    const worktop = item.measurements.worktopHeight;
    const hutchHeight = item.measurements.hutchHeight;
    const hutchDepth = item.measurements.hutchDepth;
    const frame = inches(1.2);
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, worktop - trim / 2, 0]} material={wood.light}>
          <boxGeometry args={[length, trim, depth]} />

        </mesh>
        {[-1, 1].flatMap((side) => [-1, 1].map((end) => <mesh castShadow receiveShadow key={`${side}-${end}`} position={[side * (length / 2 - frame / 2), (worktop - trim) / 2, end * (depth / 2 - frame / 2)]} material={wood.metal}>
          <boxGeometry args={[frame, worktop - trim, frame]} />

        </mesh>))}
        <mesh castShadow receiveShadow position={[0, worktop - inches(8), -depth / 2 + frame / 2]} material={wood.metal}>
          <boxGeometry args={[length - frame * 2, frame, frame]} />

        </mesh>
        {[-1, 1].flatMap((side) => [-1, 1].map((end) => <mesh castShadow receiveShadow key={`${side}-${end}`} position={[side * (length / 2 - frame / 2), worktop + (hutchHeight - trim) / 2, -depth / 2 + (end === -1 ? frame / 2 : hutchDepth - frame / 2)]} material={wood.metal}>
          <boxGeometry args={[frame, hutchHeight - trim, frame]} />

        </mesh>))}
        <mesh castShadow receiveShadow position={[0, height - trim / 2, -depth / 2 + hutchDepth / 2]} material={wood.light}>
          <boxGeometry args={[length, trim, hutchDepth]} />

        </mesh>
        <mesh castShadow receiveShadow position={[0, worktop + inches(13), -depth / 2 + hutchDepth / 2]} material={wood.light}>
          <boxGeometry args={[length - frame * 2, inches(1), hutchDepth - frame * 2]} />

        </mesh>
      </group>
    );
  }
  if (item.category === "dresser" && height !== null) return (
    <group>
      <mesh castShadow receiveShadow position={[0, (height - inches(1)) / 2, -inches(0.25)]} material={wood.warm}>
        <boxGeometry args={[length, height - inches(1), depth - inches(0.5)]} />

      </mesh>
      <mesh castShadow receiveShadow position={[0, height - inches(0.5), 0]} material={wood.light}>
        <boxGeometry args={[length, inches(1), depth]} />

      </mesh>
      <mesh position={[0, (height - inches(1)) / 2, depth / 2 - inches(0.47)]}>
        <boxGeometry args={[length - inches(0.75), height - inches(1.25), inches(0.06)]} />
        <meshStandardMaterial color="#76583d" roughness={0.95} />
      </mesh>
      {[0, 1, 2, 3].map((row) => <mesh castShadow receiveShadow key={row} position={[0, (height - inches(1)) * (row + 0.5) / 4, depth / 2 - inches(0.25)]} material={wood.light}>
        <boxGeometry args={[length - inches(1), (height - inches(1)) / 4 - inches(0.8), inches(0.5)]} />

      </mesh>)}
    </group>
  );
  if (height === null) {
    return (
      <mesh castShadow receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[length, depth]} />
        <meshStandardMaterial color="#ddd9cd" />
      </mesh>
    );
  }
  return (
    <mesh castShadow receiveShadow position={[0, height / 2, 0]} material={wood.warm}>
      <boxGeometry args={[length, height, depth]} />

    </mesh>
  );
}

function insideRoom(room: Pick<Room, "walls">, x: number, z: number) {
  let inside = false;
  for (const wall of room.walls) {
    const a = wall.start, b = wall.end;
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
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

function FixtureModel({ fixture, room }: { fixture: FixtureFootprint; room: Room }) {
  if (!fixture.kind) {
    const front = closetFront(fixture, room);
    const sideways = front.startsWith("x"), width = sideways ? fixture.depth : fixture.width, depth = sideways ? fixture.width : fixture.depth;
    const angle = { "z-": 0, "z+": Math.PI, "x-": Math.PI / 2, "x+": -Math.PI / 2 }[front];
    const shelfDepth = Math.min(depth - inches(2), inches(16));
    const shelfBack = depth / 2 - inches(1), shelfFront = shelfBack - shelfDepth;
    const railZ = shelfBack + inches(0.25);
    const wires = Math.max(4, Math.floor(width / inches(4)));
    return <group position={[fixture.x, 0, fixture.z]} rotation={[0, angle, 0]}>
      {[-1, 1].map((side) => <group key={side} position={[side * width * 0.3, 0, railZ]}>
        <mesh position={[0, inches(35), 0]}><boxGeometry args={[inches(1), inches(70), inches(0.4)]} /><meshStandardMaterial color="#c8cece" metalness={0.35} roughness={0.58} /></mesh>
        {[0, 1, 2, 3, 4, 5].map((slot) => <mesh key={slot} position={[0, inches(47 + slot * 4), -inches(0.21)]}><boxGeometry args={[inches(0.3), inches(0.8), inches(0.08)]} /><meshStandardMaterial color="#8d999b" /></mesh>)}
        <mesh position={[0, inches(60), (shelfFront - railZ) / 2]}><boxGeometry args={[inches(0.5), inches(0.5), railZ - shelfFront]} /><meshStandardMaterial color="#c6cccc" /></mesh>
      </group>)}
      {[shelfFront, shelfBack].map((z) => <mesh key={z} position={[0, inches(64), z]}><boxGeometry args={[width - inches(1), inches(0.35), inches(0.4)]} /><meshStandardMaterial color="#d4d9d8" metalness={0.3} roughness={0.55} /></mesh>)}
      {Array.from({ length: wires + 1 }, (_, index) => <mesh key={index} position={[-width / 2 + inches(0.5) + index * (width - inches(1)) / wires, inches(64), (shelfFront + shelfBack) / 2]}><boxGeometry args={[inches(0.25), inches(0.25), shelfDepth]} /><meshStandardMaterial color="#d4d9d8" metalness={0.3} roughness={0.55} /></mesh>)}
      <mesh position={[0, inches(57), shelfFront + inches(1)]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[inches(0.45), inches(0.45), width - inches(1), 8]} /><meshStandardMaterial color="#b7c0c1" metalness={0.45} roughness={0.45} /></mesh>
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

export function RoomModel({ room, showFurniture = true, wallMode = "adaptive", selectedId, invalidId = null, onFurnitureDown, onFurnitureMove, onFurnitureUp }: { room: Room; showFurniture?: boolean; wallMode?: "adaptive" | "transparent"; selectedId: string | null; invalidId?: string | null; onFurnitureDown: (event: ThreeEvent<PointerEvent>, item: FurniturePlacement) => void; onFurnitureMove: (event: ThreeEvent<PointerEvent>, item: FurniturePlacement) => void; onFurnitureUp: (event: ThreeEvent<PointerEvent>) => void }) {
  const oak = useTexture("/textures/oak-veneer-03.jpg");
  const [plasterNormal, laminateColor, laminateNormal] = useTexture([
    "/textures/white_plaster_02_nor_gl_1k.jpg",
    "/textures/laminate_floor_03_diff_1k.jpg",
    "/textures/laminate_floor_03_nor_gl_1k.jpg",
  ]);
  const wood = useMemo<WoodMaterials>(() => {
    const horizontal = oak.clone();
    horizontal.colorSpace = SRGBColorSpace;
    horizontal.wrapS = horizontal.wrapT = RepeatWrapping;
    horizontal.repeat.set(2, 1);
    horizontal.needsUpdate = true;
    const vertical = horizontal.clone();
    vertical.rotation = Math.PI / 2;
    vertical.needsUpdate = true;
    return {
      light: new MeshStandardMaterial({ map: horizontal, color: "#dfba91", roughness: 0.76 }),
      warm: new MeshStandardMaterial({ map: horizontal, color: "#d8ad7d", roughness: 0.82 }),
      upright: new MeshStandardMaterial({ map: vertical, color: "#dfb78b", roughness: 0.8 }),
      metal: new MeshStandardMaterial({ color: "#353734", metalness: 0.58, roughness: 0.57 }),
    };
  }, [oak]);
  const surfaces = useMemo(() => {
    const wallNormal = plasterNormal.clone();
    wallNormal.wrapS = wallNormal.wrapT = RepeatWrapping;
    wallNormal.needsUpdate = true;
    const floorColor = laminateColor.clone();
    floorColor.colorSpace = SRGBColorSpace;
    floorColor.wrapS = floorColor.wrapT = RepeatWrapping;
    floorColor.repeat.set(1 / 2.1, 1 / 2.1);
    floorColor.anisotropy = 4;
    floorColor.needsUpdate = true;
    const floorNormal = laminateNormal.clone();
    floorNormal.wrapS = floorNormal.wrapT = RepeatWrapping;
    floorNormal.repeat.copy(floorColor.repeat);
    floorNormal.needsUpdate = true;
    const paint = { color: "#f1eee7", roughness: 0.96, normalMap: wallNormal, normalScale: new Vector2(0.12, 0.12) };
    return {
      opaqueWall: new MeshStandardMaterial(paint),
      transparentWall: new MeshStandardMaterial({ ...paint, transparent: true, opacity: 0.24, depthWrite: false }),
      floor: new MeshStandardMaterial({ map: floorColor, normalMap: floorNormal, normalScale: new Vector2(0.15, 0.15), color: "#7eaae6", roughness: 0.88 }),
    };
  }, [plasterNormal, laminateColor, laminateNormal]);
  const floor = new Shape(room.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)));
  const closetFills = closetWallFills(room.walls);
  const filledWallIds = new Set(closetFills.flatMap((fill) => fill.wallIds));
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={surfaces.floor}>
        <extrudeGeometry args={[floor, { depth: 0.02, bevelEnabled: false }]} />

      </mesh>
      {room.walls.map((wall, index) => filledWallIds.has(wall.id) ? null : <WallModel key={wall.id} room={room} wall={wall} nextWall={room.walls[(index + 1) % room.walls.length]} nextFilled={filledWallIds.has(room.walls[(index + 1) % room.walls.length].id)} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} />)}
      {closetFills.map((fill) => <mesh key={fill.id} position={[fill.x, room.height / 2, fill.z]} material={surfaces.opaqueWall}>
        <boxGeometry args={[fill.width, room.height, fill.depth]} />
      </mesh>)}
      {room.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
      {room.attachedSpaces?.map((space) => (
        <group key={space.roomNumber}>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
            <shapeGeometry args={[new Shape(space.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)))]} />
            <meshStandardMaterial color="#c9d8db" />
          </mesh>
          {space.walls.map((wall, index) => <WallModel key={wall.id} room={room} wall={wall} nextWall={space.walls[(index + 1) % space.walls.length]} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} boundary={space.walls} />)}
          {space.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
        </group>
      ))}
      {showFurniture && room.defaultLayout.furniture.map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} rotation={[0, item.rotation * Math.PI / 180, 0]} onPointerDown={(event) => onFurnitureDown(event, item)} onPointerMove={(event) => onFurnitureMove(event, item)} onPointerUp={onFurnitureUp} onPointerCancel={onFurnitureUp}>
          {selectedId === item.id && <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[furniture[item.furnitureId].dimensions.length + inches(2), furniture[item.furnitureId].dimensions.depth + inches(2)]} />
            <meshBasicMaterial color={invalidId === item.id ? "#e02d3e" : "#9c70db"} transparent opacity={invalidId === item.id ? 0.8 : 0.22} depthWrite={false} />
          </mesh>}
          <FurnitureModel furnitureId={item.furnitureId} wood={wood} />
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
