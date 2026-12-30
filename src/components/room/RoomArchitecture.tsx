import type { Opening, Room, Wall } from "@/data/room";
import { doorSwing, isStall } from "@/data/room-geometry";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { DataTexture, ExtrudeGeometry, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Path, RepeatWrapping, RGBAFormat, SRGBColorSpace, Shape, Vector2 } from "three";
import { floorSlabThickness, finishedFloor, inches, interiorWallThickness } from "@/data/units";
import { traditionalHalls } from "@/data/buildings/traditional";
import { suiteHalls } from "@/data/buildings/suite";
import { TraditionalWindow } from "./TraditionalSurfaces";
import { Casing, Hallway, Sash } from "./Interior";
import { EntranceDoor, EntranceFrame, entrancePreset } from "./EntranceDoor";
import { FixtureModel } from "./FixtureModel";
import { containsPoint, entranceDoor } from "@/lib/furniture-placement";
import { bathroomPlacement } from "./bathroom-placement";
import { BathroomFixtureModel } from "./BathroomFixtures";
import { SuiteBathroomFixture, yellow } from "./SuiteFixtures";
import { SuiteWalls, finishWallFaces } from "./SuiteWalls";

const doorHardware = new MeshStandardMaterial({ color: "#777d7a", metalness: 0.72, roughness: 0.35 });
const baseboardPaint = new MeshStandardMaterial({ color: "#535657", roughness: 0.94 });
const traditionalBaseboards = Object.fromEntries(Object.entries({ ...traditionalHalls, ...suiteHalls }).map(([id, preset]) =>
  [id, new MeshStandardMaterial({ color: preset.baseboard, roughness: .7 })]));
const fadedBaseboardPaint = new MeshStandardMaterial({ color: "#535657", roughness: 0.94, transparent: true, opacity: 0.08, depthWrite: false });
const bathroomFloorEdge = new MeshStandardMaterial({ color: "#dce5e3", roughness: 0.94 });
const bathroomTile = (() => {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const grout = x < 3 || y < 3;
    const value = grout ? 168 : 220 + Math.round(6 * Math.sin(x * 37 + y * 17));
    const index = (y * 64 + x) * 4;
    pixels.set([value, value - 12, value - 31, 255], index);
  }
  const texture = new DataTexture(pixels, 64, 64, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(1 / inches(2));
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return new MeshStandardMaterial({ map: texture, roughness: .92 });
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
  if (suiteHalls[room.buildingId]) return wall.kind === "interior";
  const neighbors = [...room.walls, ...(room.attachedSpaces?.flatMap((space) => space.walls) ?? [])];
  return wall.kind === "interior" || wall.height === null || neighbors.some((other) => other !== wall && nearParallelWall(wall, other));
}

function wallThickness(room: Room, wall: Wall) {
  if (suiteHalls[room.buildingId] && isInteriorWall(room, wall)) return wall.thickness;
  if (traditionalHalls[room.buildingId] && room.openings.some(o => o.kind === "window" && o.wallId === wall.id)) {
    return Math.min(wall.thickness, inches(5.5));
  }
  if (!isInteriorWall(room, wall)) return Math.min(wall.thickness, inches(1.25));
  return room.floorOutline && wall.kind === "interior" ? wall.thickness : interiorWallThickness;
}

function WallModel({ room, wall, nextWall, nextFilled = false, withBaseboard = true, wallMode, opaquePaint, transparentPaint, doorPaint, floorPaint, boundary = room.walls }: { room: Room; wall: Wall; nextWall: Wall; nextFilled?: boolean; withBaseboard?: boolean; wallMode: "adaptive" | "transparent" | "inside" | "intro"; opaquePaint: MeshStandardMaterial; transparentPaint: MeshStandardMaterial; doorPaint: MeshStandardMaterial; floorPaint: MeshStandardMaterial; boundary?: Wall[] }) {
  const preset = traditionalHalls[room.buildingId];
  const suite = suiteHalls[room.buildingId];
  const baseboard = traditionalBaseboards[room.buildingId] ?? baseboardPaint;
  const inside = wallMode === "inside" || wallMode === "intro";
  const details = useRef<Group>(null);
  const body = useRef<Mesh[]>([]);
  const wallPaint = useMemo(() => suite ? [opaquePaint, yellow] : opaquePaint, [suite, opaquePaint]);
  const baseboards = useRef<Mesh[]>([]);
  const midpoint = { x: (wall.start.x + wall.end.x) / 2, z: (wall.start.z + wall.end.z) / 2 };
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  const nx = -dz / length, nz = dx / length;
  const measured = room.sources.footprint.status === "verified";
  // Perimeter runs follow the slab outline, outside the individual bedroom loops.
  const perimeterJoin = measured && wall.kind === "physical";
  const inward = perimeterJoin || containsPoint({ walls: boundary }, {
    x: midpoint.x + nx * inches(2), z: midpoint.z + nz * inches(2),
  }) ? 1 : -1;
  const interior = !perimeterJoin && isInteriorWall(room, wall);
  useFrame(({ camera }) => {
    const facing = ((camera.position.x - midpoint.x) * nx + (camera.position.z - midpoint.z) * nz) * inward < -inches(4);
    const faded = !interior && (wallMode === "transparent" || (wallMode === "adaptive" && facing));
    if (details.current) details.current.visible = !faded;
    for (const mesh of body.current) mesh.material = faded ? transparentPaint : wallPaint;
    for (const strip of baseboards.current) strip.material = faded ? fadedBaseboardPaint : baseboard;
  });
  if (wall.kind === "allocation") return null;
  const height = wall.height ?? room.height;
  const openings = room.openings.filter(opening => opening.wallId === wall.id).map(opening => {
    if (!measured || opening.kind !== "window") return opening;
    const width = Math.min(length, opening.width);
    const offset = Math.max(width / 2, Math.min(length - width / 2, opening.offset));
    return { ...opening, width, offset };
  });
  const partition = measured && wall.kind === "interior" && room.interiorWalls?.includes(wall);
  const visualThickness = partition || perimeterJoin ? wall.thickness : wallThickness(room, wall);
  const wallBack = partition ? -visualThickness / 2 : -visualThickness;
  const nextDx = nextWall.end.x - nextWall.start.x, nextDz = nextWall.end.z - nextWall.start.z;
  const index = boundary.indexOf(wall);
  // Independent partitions have no preceding edge in the bedroom loop.
  const previous = index < 0 ? undefined : boundary[(index + boundary.length - 1) % boundary.length];
  const concave = previous && (previous.end.x - previous.start.x) * dz - (previous.end.z - previous.start.z) * dx < -0.0001;
  const windowStep = preset && room.openings.some(o => o.kind === "window" && o.wallId === nextWall.id);
  let start = (room.floorOutline || suite || windowStep) && measured && concave && previous.render !== false
    ? wallThickness(room, previous) : 0;
  let endExtension = nextWall.kind !== "allocation" && (!nextFilled || (!room.floorOutline && measured))
    && dx * nextDz - dz * nextDx > 0.0001 ? wallThickness(room, nextWall) : 0;
  if ((room.floorOutline || suite) && measured) {
    // A perimeter connector already spans the width of the partition at its end.
    if (nextWall.kind === "interior" && room.interiorWalls?.some(join => join.kind === "physical"
      && Math.hypot(join.start.x - wall.end.x, join.start.z - wall.end.z) < .001)) endExtension = 0;

    // A hidden boundary is the opposite face of a wall drawn by another space.
    // Meet its actual thickness even where the two plan faces have different offsets.
    if (suite && (previous?.render === false || nextWall.render === false)) {
      const adjacent = [room, ...room.attachedSpaces ?? []].flatMap(space => space.walls);
      const joint = (point: Wall["start"]) => {
        for (const other of adjacent) {
          if (other.kind !== "interior" || other.render === false) continue;
          const ox = other.end.x - other.start.x, oz = other.end.z - other.start.z;
          if (Math.abs(dx * ox + dz * oz) > .0001) continue;
          const x = point.x - other.start.x, z = point.z - other.start.z;
          const along = (x * ox + z * oz) / (ox * ox + oz * oz);
          if (along < -.001 || along > 1.001) continue;
          const distance = (z * ox - x * oz) / Math.hypot(ox, oz) + other.thickness;
          if (Math.abs(distance) < inches(1.25)) return distance;
        }
        return 0;
      };
      if (previous?.render === false) start = -joint(wall.start);
      if (nextWall.render === false) endExtension = -joint(wall.end);
    }
    // Butt centered partitions against the first wall through a junction.
    if (partition && !suite) {
      const partitions = room.interiorWalls!;
      for (const other of partitions) {
        if (other === wall || other.kind !== "interior") continue;
        const ox = other.end.x - other.start.x, oz = other.end.z - other.start.z;
        if (Math.abs(dx * ox + dz * oz) > .0001) continue;
        const along = ((other.start.x - wall.start.x) * dx + (other.start.z - wall.start.z) * dz) / length;
        const across = (point: Wall["start"]) => (point.x - wall.start.x) * nx + (point.z - wall.start.z) * nz;
        const a = across(other.start), b = across(other.end);
        if (Math.min(a, b) > .001 || Math.max(a, b) < -.001) continue;
        if (Math.min(Math.abs(a), Math.abs(b)) < .001 && partitions.indexOf(other) > partitions.indexOf(wall)) continue;
        if (Math.abs(along) < .001) start = other.thickness / 2;
        if (Math.abs(along - length) < .001) endExtension = -other.thickness / 2;
      }
    }
  }
  const doors = openings.filter((opening) => opening.kind === "door" && opening.bottom === 0).sort((a, b) => a.offset - b.offset);
  const entrance = entrancePreset(room.buildingId);
  const isEntry = (door: Opening) => suite || (!door.closetDoor && door.id === "door");
  const surface = new Shape();
  surface.moveTo(start, height);
  surface.lineTo(start, doors.length && doors[0].offset - doors[0].width / 2 < 0.00001 ? doors[0].height : 0);
  for (const door of doors) {
    const left = door.offset - door.width / 2, right = door.offset + door.width / 2;
    if (left > start + 0.00001) surface.lineTo(left, 0);
    surface.lineTo(left, door.height);
    surface.lineTo(right, door.height);
    if (right < length - 0.00001) surface.lineTo(right, 0);
  }
  if (!doors.length || doors[doors.length - 1].offset + doors[doors.length - 1].width / 2 < length - 0.00001) surface.lineTo(length + endExtension, 0);
  surface.lineTo(length + endExtension, height);
  surface.closePath();
  const fullWindow = openings.find(opening => opening.kind === "window" && opening.offset - opening.width / 2 < 0.00001
    && opening.offset + opening.width / 2 > length - 0.00001);
  const atEdge = measured && !fullWindow && openings.find(opening => opening.kind === "window"
    && (opening.offset - opening.width / 2 < .00001 || opening.offset + opening.width / 2 > length - .00001));
  for (const opening of openings.filter((opening) => (opening.kind !== "door" || opening.bottom > 0) && opening !== fullWindow && opening !== atEdge)) {
    const left = opening.offset - opening.width / 2, right = opening.offset + opening.width / 2;
    const hole = new Path();
    hole.moveTo(left, opening.bottom);
    hole.lineTo(left, opening.bottom + opening.height);
    hole.lineTo(right, opening.bottom + opening.height);
    hole.lineTo(right, opening.bottom);
    hole.closePath();
    surface.holes.push(hole);
  }
  const rectangle = (bottom: number, top: number, left = 0, right = length + endExtension) => {
    const shape = new Shape();
    shape.moveTo(left, bottom);
    shape.lineTo(right, bottom);
    shape.lineTo(right, top);
    shape.lineTo(left, top);
    shape.closePath();
    return shape;
  };
  const edgeWindow = fullWindow || atEdge;
  const surfaces = edgeWindow
    ? [rectangle(0, edgeWindow.bottom, start), rectangle(edgeWindow.bottom + edgeWindow.height, height, start)]
    : [surface];
  if (measured && edgeWindow) {
    const left = edgeWindow.offset - edgeWindow.width / 2;
    const right = edgeWindow.offset + edgeWindow.width / 2;
    if (left > start + .00001) surfaces.push(rectangle(edgeWindow.bottom, edgeWindow.bottom + edgeWindow.height, start, left));
    if (right < length + endExtension - .00001) surfaces.push(rectangle(edgeWindow.bottom, edgeWindow.bottom + edgeWindow.height, right));
  }
  const baseSegments = doors.reduce<{ left: number; right: number }[]>((segments, door) => {
    const left = door.offset - door.width / 2, right = door.offset + door.width / 2;
    const last = segments.pop()!;
    if (left > last.left) segments.push({ left: last.left, right: left });
    segments.push({ left: right, right: last.right });
    return segments;
  }, [{ left: start, right: length + endExtension }]).filter(({ left, right }) => right > left);

  return (
    <group position={[wall.start.x, finishedFloor, wall.start.z]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      {surfaces.map((shape, index) => <mesh castShadow={inside} receiveShadow key={index} ref={(mesh) => { if (mesh) body.current[index] = mesh; }} position={[0, 0, wallBack]} material={wallPaint}>
        <extrudeGeometry args={[shape, { depth: visualThickness, bevelEnabled: false }]} onUpdate={geometry => {
          if (suite) finishWallFaces(geometry, room, wall, wallBack);
        }} />
      </mesh>)}
      {doors.map(door => (
        <group key={`${door.id}-frame`}>
          {wallMode === "intro" && door === entranceDoor(room) && boundary === room.walls && <group position={[door.offset, 0, -visualThickness]}>
            <Hallway height={room.height} wood={doorPaint} wall={opaquePaint} />
          </group>}
          {!room.floorOutline && (door === entranceDoor(room) || (measured && !door.closetDoor)) && <mesh position={[door.offset, -floorSlabThickness / 2, -visualThickness / 2]} material={floorPaint}>
            <boxGeometry args={[door.width, floorSlabThickness, visualThickness]} onUpdate={geometry => {
              if (!preset && !suite) return;
              // Match the slab's metre-based (x, -z) UVs across the doorway.
              const { position, uv } = geometry.attributes;
              for (let i = 0; i < position.count; i++) {
                const along = door.offset + position.getX(i);
                const across = position.getZ(i) - visualThickness / 2;
                uv.setXY(i, wall.start.x + along * dx / length + across * nx,
                  -wall.start.z - along * dz / length - across * nz);
              }
              uv.needsUpdate = true;
            }} />
          </mesh>}
        </group>
      ))}
      <group ref={details} position={[0, 0, partition ? visualThickness / 2 : 0]}>
        {doors.filter(door => suite || !door.closetDoor).map(door => <group key={door.id} position={[door.offset, door.height / 2, 0]}>
          {entrance && isEntry(door) ? <EntranceFrame opening={door} depth={visualThickness} metal={!!suite} />
            : <Casing width={door.width} height={door.height} depth={visualThickness} />}
        </group>)}
        {openings.filter(o => o.kind === "window").map(opening => <OpeningModel measured={measured} traditional={!!preset} suite={!!suite} inside={inside} key={opening.id} opening={opening} wallDepth={visualThickness} inward={inward} doorPaint={doorPaint} />)}
      </group>
      {openings.filter(o => o.kind === "door").map((opening) => {
        const connected = opening.planSource.status === "verified" && !!room.attachedSpaces?.length;
        // A standalone bedroom's entrance can be marked interior for its wall finish.
        const exterior = !interior || (!room.attachedSpaces?.length && opening === entranceDoor(room));
        const closed = wallMode === "inside" && exterior && !opening.closetDoor;
        const openForWalk = wallMode === "inside" && connected && !opening.closetDoor && !closed;
        return <group key={opening.id} position={[0, 0, partition ? visualThickness / 2 : 0]}>
          {entrance && isEntry(opening) ? <EntranceDoor opening={opening} paint={doorPaint} mirror={entrance.mirror} closed={closed || !!opening.closetDoor} openForWalk={openForWalk} depth={visualThickness} />
            : <OpeningModel closed={closed} openForWalk={openForWalk} inside={inside} opening={opening} wallDepth={visualThickness} inward={inward} doorPaint={doorPaint} />}
        </group>;
      })}
      {withBaseboard && baseSegments.map(({ left, right }, index) => <mesh receiveShadow key={left} ref={(mesh) => { if (mesh) baseboards.current[index] = mesh; }} position={[(left + right) / 2, inches(preset ? 2 : 1.75), inches(.25)]} material={baseboard}>
          <boxGeometry args={[right - left, inches(preset ? 4 : 3.5), inches(.5)]} />
        </mesh>)}
    </group>
  );
}

function OpeningModel({ measured, traditional, suite, closed, openForWalk, inside, opening, wallDepth, inward, doorPaint }: { measured?: boolean; traditional?: boolean; suite?: boolean; closed?: boolean; openForWalk?: boolean; inside: boolean; opening: Opening; wallDepth: number; inward: number; doorPaint: MeshStandardMaterial }) {
  const y = opening.bottom + opening.height / 2;
  if (opening.kind === "door") {
    if (opening.swingUnknown && !closed) return null;
    const { direction, hinge: swingHinge, width: leafWidth, angle: swingAngle } = doorSwing(opening, openForWalk);
    // The casing projects 4.5 mm at each jamb and 4 mm at the sill and header.
    const width = closed ? opening.width - .009 : leafWidth;
    const hinge = closed ? opening.offset - direction * width / 2 : swingHinge;
    const angle = closed ? 0 : -direction * (swingAngle || 90 * inward) * Math.PI / 180;
    return (
      <group position={[hinge, 0, -wallDepth / 2]} rotation={[0, angle, 0]}>
        <mesh castShadow receiveShadow position={[direction * width / 2, y, 0]} material={doorPaint}>
          <boxGeometry args={[width, closed ? opening.height - .008 : opening.height - inches(1), inches(1.5)]} />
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
  if (traditional || suite) return <group position={[opening.offset, y, 0]}>
    <TraditionalWindow opening={opening} depth={wallDepth} suite={!!suite} />
  </group>;
  const jamb = Math.max(inches(0.7), (opening.width - (opening.innerWidth ?? opening.width - inches(2))) / 2);
  const glassWidth = opening.width - jamb * 2;
  const rail = Math.min(inches(1.25), opening.height / 12);
  const glassHeight = opening.height - rail * 2;
  return (
    <group position={[opening.offset, y, 0]}>
      <Sash width={measured ? glassWidth : opening.width} height={opening.height} depth={wallDepth} fitted={measured} />
      {(!inside || measured) && <mesh position={[0, 0, -wallDepth * 0.7]}>
        <boxGeometry args={[glassWidth, glassHeight, inches(0.2)]} />
        <meshPhysicalMaterial color="#91bbc4" roughness={0.16} metalness={0.05} transparent opacity={0.24} depthWrite={false} />
      </mesh>}
      {[-1, 1].map((side) => <mesh receiveShadow key={side} position={[side * (opening.width - jamb) / 2, 0, -wallDepth / 2]}>
        <boxGeometry args={[jamb, opening.height, wallDepth]} />
        <meshStandardMaterial color="#d5d6d2" roughness={0.72} />
      </mesh>)}
      {[-1, 1].map((end) => <mesh receiveShadow key={end} position={[0, end * (opening.height - rail) / 2, -wallDepth / 2]}>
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

// Suite finishes reach the outer edge, so they cannot be triangulated as enclosed holes.
function floorSections(outline: NonNullable<Room["floorOutline"]>, spaces: NonNullable<Room["attachedSpaces"]>) {
  const boundary = { walls: outline.map((start, i) => ({ start, end: outline[(i + 1) % outline.length], thickness: 0, id: "" })) };
  const points = [...outline, ...spaces.flatMap(space => space.walls.map(wall => wall.start))];
  const cuts = (axis: "x" | "z") => [...new Set(points.map(p => p[axis]))].sort((a, b) => a - b);
  const xs = cuts("x"), zs = cuts("z");
  const sections: Shape[][] = [[], [], []];
  for (let i = 1; i < xs.length; i++) {
    for (let j = 1; j < zs.length; j++) {
      const left = xs[i - 1], right = xs[i], top = zs[j - 1], bottom = zs[j];
      const center = { x: (left + right) / 2, z: (top + bottom) / 2 };
      if (!containsPoint(boundary, center)) continue;
      const space = spaces.find(space => containsPoint(space, center));
      const finish = !space ? 0 : space.kind === "bathroom" ? 1 : 2;
      sections[finish].push(new Shape([new Vector2(left, -top), new Vector2(right, -top),
        new Vector2(right, -bottom), new Vector2(left, -bottom)]));
    }
  }
  return sections;
}

export function RoomArchitecture({ room, wallMode, surfaces }: { room: Room; wallMode: "adaptive" | "transparent" | "inside" | "intro"; surfaces: { floor: MeshStandardMaterial; opaqueWall: MeshStandardMaterial; transparentWall: MeshStandardMaterial; door: MeshStandardMaterial } }) {
  const suite = suiteHalls[room.buildingId];
  const inside = wallMode === "inside" || wallMode === "intro";
  const outline = room.floorOutline ?? room.walls.map(wall => wall.start);
  const floor = new Shape(outline.map(point => new Vector2(point.x, -point.z)));
  const measured = room.sources.footprint.status === "verified";
  const finishes = room.floorOutline && room.attachedSpaces?.filter(space => space.kind !== "bedroom");
  const sections = finishes?.length ? floorSections(outline, finishes) : null;
  const closetFills = measured ? [] : closetWallFills(room);
  const filledWallIds = new Set(closetFills.flatMap((fill) => fill.wallIds));
  return <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, finishedFloor - floorSlabThickness, 0]} material={surfaces.floor}>
        <extrudeGeometry args={[floor, { depth: floorSlabThickness, bevelEnabled: false }]} onUpdate={(geometry: ExtrudeGeometry) => {
          // The finish meshes replace the top cap. Keep the slab's exterior sides.
          if (sections) geometry.setDrawRange(geometry.groups[1].start, geometry.groups[1].count);
        }} />
      </mesh>
      {sections?.map((shapes, index) => shapes.length > 0 && <mesh key={index} receiveShadow
        rotation={[-Math.PI / 2, 0, 0]} position={[0, finishedFloor, 0]}
        material={index === 0 || (suite && index === 2) ? surfaces.floor : index === 1 ? bathroomTile : undefined}>
        <shapeGeometry args={[shapes]} />
        {index === 2 && !suite && <meshStandardMaterial color="#c9d8db" />}
      </mesh>)}
      {room.walls.map((wall, index) => filledWallIds.has(wall.id) ? null : <WallModel key={wall.id} room={room} wall={wall} nextWall={room.walls[(index + 1) % room.walls.length]} nextFilled={filledWallIds.has(room.walls[(index + 1) % room.walls.length].id)} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} floorPaint={surfaces.floor} />)}
      {room.interiorWalls?.filter(wall => !room.openings.some(o => o.wallId === wall.id && isStall(room, o))).map((wall) => <WallModel key={wall.id} room={room} wall={wall} nextWall={wall} withBaseboard={false} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} floorPaint={surfaces.floor} />)}
      {closetFills.map((fill) => <mesh key={fill.id} position={[fill.x, room.height / 2, fill.z]} material={surfaces.opaqueWall}>
        <boxGeometry args={[fill.width, room.height, fill.depth]} />
      </mesh>)}
      {room.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={room} />)}
      {room.attachedSpaces?.map((space) => {
        const bathroom = space.kind === "bathroom" ? bathroomPlacement(space) : null;
        return <group key={space.roomNumber}>
          {!room.floorOutline && <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, finishedFloor - floorSlabThickness, 0]} material={bathroom ? [bathroomTile, bathroomFloorEdge] : space.kind === "bedroom" ? surfaces.floor : undefined}>
            <extrudeGeometry args={[new Shape(space.walls.map((wall) => new Vector2(wall.start.x, -wall.start.z))), { depth: floorSlabThickness, bevelEnabled: false }]} />
            {!bathroom && space.kind !== "bedroom" && <meshStandardMaterial color="#c9d8db" />}
          </mesh>}
          {space.walls.map((wall, index) => wall.render === false || (!measured && coveredByMainWall(wall, room.walls)) ? null : <WallModel key={wall.id} room={room} wall={wall} nextWall={space.walls[(index + 1) % space.walls.length]} nextFilled={space.walls[(index + 1) % space.walls.length].render === false || (!measured && coveredByMainWall(space.walls[(index + 1) % space.walls.length], room.walls))} withBaseboard={space.kind !== "bathroom"} wallMode={wallMode} opaquePaint={surfaces.opaqueWall} transparentPaint={surfaces.transparentWall} doorPaint={surfaces.door} floorPaint={bathroom ? bathroomTile : surfaces.floor} boundary={space.walls} />)}
          {bathroom?.partition && <mesh position={[bathroom.partition.x, finishedFloor + room.height / 2, bathroom.partition.z]}>
            <boxGeometry args={[bathroom.partition.width, room.height, bathroom.partition.depth]} />
            <meshPhysicalMaterial color="#b9ced0" roughness={0.22} metalness={0.05} transparent opacity={0.42} depthWrite={false} />
          </mesh>}
          {bathroom?.partition && <mesh castShadow receiveShadow position={[
            bathroom.partition.x + (bathroom.partition.width > bathroom.partition.depth ? (bathroom.fixtures.find((fixture) => fixture.kind === "shower")?.front === "x+" ? 1 : -1) * (bathroom.partition.width / 2 - inches(0.12)) : 0),
            finishedFloor + room.height / 2,
            bathroom.partition.z + (bathroom.partition.depth > bathroom.partition.width ? (bathroom.fixtures.find((fixture) => fixture.kind === "shower")?.front === "z+" ? 1 : -1) * (bathroom.partition.depth / 2 - inches(0.12)) : 0),
          ]}>
            <boxGeometry args={[bathroom.partition.width > bathroom.partition.depth ? inches(0.25) : bathroom.partition.width, room.height, bathroom.partition.depth > bathroom.partition.width ? inches(0.25) : bathroom.partition.depth]} />
            <meshStandardMaterial color="#a9b8b9" metalness={0.5} roughness={0.45} />
          </mesh>}
          {bathroom && suite && <SuiteWalls room={room} space={space} inside={inside} transparent={wallMode === "transparent"} />}
          {bathroom?.fixtures.map((fixture) => suite
            ? <SuiteBathroomFixture key={`${fixture.kind}-${fixture.x}-${fixture.z}`} fixture={fixture} space={space} partitions={room.interiorWalls ?? []} inside={inside}
              builtInHeight={room.buildingId === "oakland" ? room.height : undefined} />
            : <BathroomFixtureModel key={`${fixture.kind}-${fixture.x}-${fixture.z}`} fixture={fixture} />)}
          {!bathroom && space.fixtures.map((fixture) => <FixtureModel key={fixture.id} fixture={fixture} room={{ ...room, walls: space.walls }} />)}
        </group>;
      })}
  </group>;
}
