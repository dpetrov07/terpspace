import type { Opening, Room, Wall } from "@/data/room";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { DataTexture, Group, Mesh, MeshStandardMaterial, Path, RepeatWrapping, RGBAFormat, SRGBColorSpace, Shape, Vector2 } from "three";
import { floorSlabThickness, finishedFloor, inches, interiorWallThickness } from "@/data/units";
import { Casing, Hallway, Sash } from "./Interior";
import { FixtureModel } from "./FixtureModel";
import { containsPoint, entranceDoor } from "@/lib/furniture-placement";
import { bathroomPlacement } from "./bathroom-placement";
import { BathroomFixtureModel } from "./BathroomFixtures";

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

function nearParallelWall(wall: Wall, other: Wall) {
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
  const project = (point: Wall["start"]) => ({
    along: (point.x - wall.start.x) * ux + (point.z - wall.start.z) * uz,
    across: Math.abs((point.x - wall.start.x) * uz - (point.z - wall.start.z) * ux),
  });
  const start = project(other.start), end = project(other.end);
  return start.across <= interiorWallThickness && end.across <= interiorWallThickness
    && Math.min(length, Math.max(start.along, end.along)) - Math.max(0, Math.min(start.along, end.along)) > inches(1);
}

function isInteriorWall(room: Room, wall: Wall) {
  const neighbors = [...room.walls, ...(room.attachedSpaces?.flatMap((space) => space.walls) ?? [])];
  return wall.kind === "interior" || wall.height === null || neighbors.some((other) => other !== wall && nearParallelWall(wall, other));
}

function wallThickness(room: Room, wall: Wall) {
  return isInteriorWall(room, wall) ? interiorWallThickness : Math.min(wall.thickness, inches(1.25));
}

function doorHinge(opening: Opening) {
  return opening.doorLeaf?.hingeOffset ?? opening.offset - opening.width / 2;
}

function WallModel({ room, wall, nextWall, nextFilled = false, withBaseboard = true, wallMode, opaquePaint, transparentPaint, doorPaint, floorPaint, boundary = room.walls }: { room: Room; wall: Wall; nextWall: Wall; nextFilled?: boolean; withBaseboard?: boolean; wallMode: "adaptive" | "transparent" | "inside" | "intro"; opaquePaint: MeshStandardMaterial; transparentPaint: MeshStandardMaterial; doorPaint: MeshStandardMaterial; floorPaint: MeshStandardMaterial; boundary?: Wall[] }) {
  const inside = wallMode === "inside" || wallMode === "intro";
  const details = useRef<Group>(null);
  const body = useRef<Mesh[]>([]);
  const baseboards = useRef<Mesh[]>([]);
  const midpoint = { x: (wall.start.x + wall.end.x) / 2, z: (wall.start.z + wall.end.z) / 2 };
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const nx = -dz / length, nz = dx / length;
  const inward = containsPoint({ walls: boundary }, { x: midpoint.x + nx * inches(2), z: midpoint.z + nz * inches(2) }) ? 1 : -1;
  const interior = isInteriorWall(room, wall);
  useFrame(({ camera }) => {
    const facing = ((camera.position.x - midpoint.x) * nx + (camera.position.z - midpoint.z) * nz) * inward < -inches(4);
    const faded = wallMode === "transparent" || (!inside && !interior && facing);
    if (details.current) details.current.visible = !faded;
    for (const mesh of body.current) mesh.material = faded ? transparentPaint : opaquePaint;
    for (const baseboard of baseboards.current) baseboard.material = faded ? fadedBaseboardPaint : baseboardPaint;
  });
  if (wall.kind === "allocation") return null;
  const height = wall.height ?? room.height;
  const openings = room.openings.filter((opening) => opening.wallId === wall.id);
  const visualThickness = wallThickness(room, wall);
  const nextDx = nextWall.end.x - nextWall.start.x, nextDz = nextWall.end.z - nextWall.start.z;
  const endExtension = nextWall.kind !== "allocation" && !nextFilled && dx * nextDz - dz * nextDx > 0.0001
    ? wallThickness(room, nextWall) : 0;
  const doors = openings.filter((opening) => opening.kind === "door" && opening.bottom === 0).sort((a, b) => a.offset - b.offset);
  const surface = new Shape();
  surface.moveTo(0, height);
  surface.lineTo(0, doors.length && doors[0].offset - doors[0].width / 2 < 0.00001 ? doors[0].height : 0);
  for (const door of doors) {
    const left = door.offset - door.width / 2, right = door.offset + door.width / 2;
    if (left > 0.00001) surface.lineTo(left, 0);
    surface.lineTo(left, door.height);
    surface.lineTo(right, door.height);
    if (right < length - 0.00001) surface.lineTo(right, 0);
  }
  if (!doors.length || doors[doors.length - 1].offset + doors[doors.length - 1].width / 2 < length - 0.00001) surface.lineTo(length + endExtension, 0);
  surface.lineTo(length + endExtension, height);
  surface.closePath();
  const fullWindow = openings.find((opening) => opening.kind === "window" && opening.offset - opening.width / 2 < 0.00001 && opening.offset + opening.width / 2 > length - 0.00001);
  for (const opening of openings.filter((opening) => (opening.kind !== "door" || opening.bottom > 0) && opening !== fullWindow)) {
    const left = opening.offset - opening.width / 2, right = opening.offset + opening.width / 2;
    const hole = new Path();
    hole.moveTo(left, opening.bottom);
    hole.lineTo(left, opening.bottom + opening.height);
    hole.lineTo(right, opening.bottom + opening.height);
    hole.lineTo(right, opening.bottom);
    hole.closePath();
    surface.holes.push(hole);
  }
  const rectangle = (bottom: number, top: number) => {
    const shape = new Shape();
    shape.moveTo(0, bottom);
    shape.lineTo(length + endExtension, bottom);
    shape.lineTo(length + endExtension, top);
    shape.lineTo(0, top);
    shape.closePath();
    return shape;
  };
  const surfaces = fullWindow
    ? [rectangle(0, fullWindow.bottom), rectangle(fullWindow.bottom + fullWindow.height, height)]
    : [surface];
  const baseSegments = doors.reduce<{ left: number; right: number }[]>((segments, door) => {
    const left = door.offset - door.width / 2, right = door.offset + door.width / 2;
    const last = segments.pop()!;
    if (left > last.left) segments.push({ left: last.left, right: left });
    segments.push({ left: right, right: last.right });
    return segments;
  }, [{ left: 0, right: length + endExtension }]).filter(({ left, right }) => right > left);

  return (
    <group position={[wall.start.x, finishedFloor, wall.start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      {surfaces.map((shape, index) => <mesh castShadow={inside} receiveShadow key={index} ref={(mesh) => { if (mesh) body.current[index] = mesh; }} position={[0, 0, -visualThickness]} material={opaquePaint}>
        <extrudeGeometry args={[shape, { depth: visualThickness, bevelEnabled: false }]} />
      </mesh>)}
      {doors.map((door, index) => {
        const hinge = doorHinge(door);
        const edge = hinge > door.offset ? door.offset + door.width / 2 : door.offset - door.width / 2;
        const side = hinge > door.offset ? -1 : 1;
        return <group key={`${door.id}-frame`}>
          {wallMode === "intro" && door === entranceDoor(room) && boundary === room.walls && <group position={[door.offset, 0, -visualThickness]}>
            <Hallway height={room.height} wood={doorPaint} wall={opaquePaint} />
          </group>}
          <mesh ref={(mesh) => { if (mesh) body.current[surfaces.length + index] = mesh; }} position={[(edge + hinge) / 2 + side * inches(0.25), door.height / 2, -visualThickness / 2]} material={opaquePaint}>
            <boxGeometry args={[Math.abs(hinge - edge) + inches(0.5), door.height, visualThickness]} />
          </mesh>
          {door === room.openings.find((opening) => opening.kind === "door") && <mesh position={[door.offset, -floorSlabThickness / 2, -visualThickness / 2]} material={floorPaint}>
            <boxGeometry args={[door.width, floorSlabThickness, visualThickness]} />
          </mesh>}
        </group>;
      })}
      <group ref={details}>
        {doors.map(door => <group key={door.id} position={[door.offset, door.height / 2, 0]}><Casing width={door.width} height={door.height} depth={visualThickness} /></group>)}
        {openings.filter(o => o.kind === "window").map(opening => <OpeningModel inside={inside} key={opening.id} opening={opening} wallDepth={visualThickness} inward={inward} doorPaint={doorPaint} />)}
      </group>
      {openings.filter(o => o.kind === "door").map((opening) => <OpeningModel closed={wallMode === "inside" && opening === entranceDoor(room)} inside={inside} key={opening.id} opening={opening} wallDepth={visualThickness} inward={inward} doorPaint={doorPaint} />)}
      {withBaseboard && baseSegments.map(({ left, right }, index) => <mesh receiveShadow key={left} ref={(mesh) => { if (mesh) baseboards.current[index] = mesh; }} position={[(left + right) / 2, inches(1.75), inches(.25)]} material={baseboardPaint}>
          <boxGeometry args={[right - left, inches(3.5), inches(.5)]} />
        </mesh>)}
    </group>
  );
}

function OpeningModel({ closed, inside, opening, wallDepth, inward, doorPaint }: { closed?: boolean; inside: boolean; opening: Opening; wallDepth: number; inward: number; doorPaint: MeshStandardMaterial }) {
  const y = opening.bottom + opening.height / 2;
  if (opening.kind === "door") {
    const leaf = opening.doorLeaf;
    const direction = doorHinge(opening) > opening.offset ? -1 : 1;
    const hinge = closed ? opening.offset - direction * opening.width / 2 : doorHinge(opening);
    const width = closed ? opening.width : leaf?.width ?? opening.width - inches(2);
    const angle = closed ? 0 : -direction * (leaf?.openAngleDegrees || 90 * inward) * Math.PI / 180;
    return (
      <group position={[hinge, 0, -wallDepth / 2]} rotation={[0, angle, 0]}>
        <mesh castShadow receiveShadow position={[direction * width / 2, y, 0]} material={doorPaint}>
          <boxGeometry args={[width, closed ? opening.height : opening.height - inches(1), inches(1.5)]} />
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
  return (
    <group position={[opening.offset, y, 0]}>
      <Sash width={opening.width} height={opening.height} depth={wallDepth} />
      {!inside && <mesh position={[0, 0, -wallDepth * 0.7]}>
        <boxGeometry args={[glassWidth, glassHeight, inches(0.2)]} />
        <meshPhysicalMaterial color="#91bbc4" roughness={0.16} metalness={0.05} transparent opacity={0.24} depthWrite={false} />
      </mesh>}
      {[-1, 1].map((side) => <mesh key={side} position={[side * (opening.width - jamb) / 2, 0, -wallDepth / 2]}>
        <boxGeometry args={[jamb, opening.height, wallDepth]} />
        <meshStandardMaterial color="#d5d6d2" roughness={0.72} />
      </mesh>)}
      {[-1, 1].map((end) => <mesh key={end} position={[0, end * (opening.height - rail) / 2, -wallDepth / 2]}>
        <boxGeometry args={[glassWidth, rail, wallDepth]} />
        <meshStandardMaterial color="#d5d6d2" roughness={0.72} />
      </mesh>)}
    </group>
  );
}

function closetWallFills(room: Room) {
  const walls = room.walls;
  return walls.flatMap((wall, index) => {
    if (wall.height === null || wall.kind === "allocation") return [];
    const partitions: Wall[] = [];
    let nextIndex = (index + 1) % walls.length;
    while (walls[nextIndex].height === null && nextIndex !== index) {
      partitions.push(walls[nextIndex]);
      nextIndex = (nextIndex + 1) % walls.length;
    }
    if (!partitions.length) {
      const candidates = [1, 2, 3].map((offset) => walls[(index + offset) % walls.length]);
      const [first, middle, last] = candidates;
      const fx = first.end.x - first.start.x, fz = first.end.z - first.start.z;
      const lx = last.end.x - last.start.x, lz = last.end.z - last.start.z;
      if (candidates.every((part) => part.kind !== "allocation" && part.height !== null && !room.openings.some((opening) => opening.wallId === part.id))
        && Math.hypot(middle.end.x - middle.start.x, middle.end.z - middle.start.z) <= inches(8)
        && Math.hypot(fx, fz) > inches(8) && Math.hypot(lx, lz) > inches(8)
        && Math.abs(Math.hypot(fx, fz) - Math.hypot(lx, lz)) <= inches(1)
        && Math.abs(fx * lz - fz * lx) < 0.0001 && fx * lx + fz * lz < 0) {
        partitions.push(...candidates);
        nextIndex = (index + 4) % walls.length;
      }
    }
    const next = walls[nextIndex];
    const dx = next.start.x - wall.end.x, dz = next.start.z - wall.end.z;
    const length = Math.hypot(dx, dz);
    const parallel = (edge: Wall) => Math.abs((edge.end.x - edge.start.x) * dz - (edge.end.z - edge.start.z) * dx) < 0.0001;
    if (partitions.length !== 3 || next.kind === "allocation") return [];
    const thickness = Math.min(wallThickness(room, wall), wallThickness(room, next));
    const points = [partitions[0].start, partitions[0].end, partitions[1].end, partitions[2].end];
    const xs = points.map((point) => point.x), zs = points.map((point) => point.z);
    const fill = (left: number, right: number, top: number, bottom: number) => {
      const first = partitions[0], fx = first.end.x - first.start.x, fz = first.end.z - first.start.z;
      if (Math.abs(fx) > Math.abs(fz)) {
        if (fx < 0) bottom = Math.max(bottom, top + interiorWallThickness);
        else top = Math.min(top, bottom - interiorWallThickness);
      } else if (fz > 0) right = Math.max(right, left + interiorWallThickness);
      else left = Math.min(left, right - interiorWallThickness);
      return { id: `${wall.id}-closet-fill`, wallIds: partitions.map((part) => part.id),
        x: (left + right) / 2, z: (top + bottom) / 2, width: right - left, depth: bottom - top };
    };
    if (length > inches(8)) {
      const [first, middle, last] = partitions;
      const firstDx = first.end.x - first.start.x, firstDz = first.end.z - first.start.z;
      const lastDx = last.end.x - last.start.x, lastDz = last.end.z - last.start.z;
      if (Math.hypot(middle.end.x - middle.start.x, middle.end.z - middle.start.z) > inches(8)
        || Math.abs(firstDx * lastDz - firstDz * lastDx) > 0.0001
        || firstDx * lastDx + firstDz * lastDz >= 0) return [];
      const extension = wallThickness(room, wall);
      const left = Math.min(...xs) + (firstDx > 0 ? -extension : 0);
      const right = Math.max(...xs) + (firstDx < 0 ? extension : 0);
      const top = Math.min(...zs) + (firstDz > 0 ? -extension : 0);
      const bottom = Math.max(...zs) + (firstDz < 0 ? extension : 0);
      return [fill(left, right, top, bottom)];
    }
    if (!parallel(wall) || !parallel(next)) return [];
    const left = Math.min(...xs) + (dz < 0 ? -thickness : 0);
    const right = Math.max(...xs) + (dz > 0 ? thickness : 0);
    const top = Math.min(...zs) + (dx > 0 ? -thickness : 0);
    const bottom = Math.max(...zs) + (dx < 0 ? thickness : 0);
    return [fill(left, right, top, bottom)];
  });
}

function coveredByMainWall(wall: Wall, mainWalls: Wall[]) {
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const ux = dx / length, uz = dz / length;
  const spans = mainWalls.flatMap((main) => {
    const project = (point: Wall["start"]) => ({
      along: (point.x - wall.start.x) * ux + (point.z - wall.start.z) * uz,
      across: Math.abs((point.x - wall.start.x) * uz - (point.z - wall.start.z) * ux),
    });
    const start = project(main.start), end = project(main.end);
    return start.across <= wall.thickness * 2 && end.across <= wall.thickness * 2
      ? [[Math.max(0, Math.min(start.along, end.along)), Math.min(length, Math.max(start.along, end.along))]] : [];
  }).sort((a, b) => a[0] - b[0]);
  let covered = 0;
  for (const [start, end] of spans) {
    if (start > covered + wall.thickness * 2) return false;
    covered = Math.max(covered, end);
  }
  return spans.length > 0 && covered >= length - wall.thickness * 2;
}

export function RoomArchitecture({ room, wallMode, surfaces }: { room: Room; wallMode: "adaptive" | "transparent" | "inside" | "intro"; surfaces: { floor: MeshStandardMaterial; opaqueWall: MeshStandardMaterial; transparentWall: MeshStandardMaterial; door: MeshStandardMaterial } }) {
  const floor = new Shape(room.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z)));
  const closetFills = closetWallFills(room);
  const filledWallIds = new Set(closetFills.flatMap((fill) => fill.wallIds));
  return <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, finishedFloor - floorSlabThickness, 0]} material={surfaces.floor}>
        <extrudeGeometry args={[floor, { depth: floorSlabThickness, bevelEnabled: false }]} />

      </mesh>
      {room.walls.map((wall, index) => filledWallIds.has(wall.id) ? null : <WallModel key={wall.id} room={room} wall={wall} nextWall={room.walls[(index + 1) % room.walls.length]} nextFilled={filledWallIds.has(room.walls[(index + 1) % room.walls.length].id)} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} floorPaint={surfaces.floor} />)}
      {room.interiorWalls?.map((wall) => <WallModel key={wall.id} room={room} wall={wall} nextWall={wall} withBaseboard={false} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} floorPaint={surfaces.floor} />)}
      {closetFills.map((fill) => <mesh key={fill.id} position={[fill.x, room.height / 2, fill.z]} material={wallMode === "transparent" ? surfaces.transparentWall : surfaces.opaqueWall}>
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
          {space.walls.map((wall, index) => wall.render === false || coveredByMainWall(wall, room.walls) ? null : <WallModel key={wall.id} room={room} wall={wall} nextWall={space.walls[(index + 1) % space.walls.length]} nextFilled={space.walls[(index + 1) % space.walls.length].render === false || coveredByMainWall(space.walls[(index + 1) % space.walls.length], room.walls)} withBaseboard={space.kind !== "bathroom"} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} floorPaint={bathroom ? bathroomTile : surfaces.floor} boundary={space.walls} />)}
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
