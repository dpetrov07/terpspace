import { DoubleSide, MeshStandardMaterial, Shape, Path, Vector2, type PlaneGeometry } from "three";
import type { AttachedSpace, FixtureFootprint, Wall } from "@/data/room";
import { counterGeometry } from "@/data/buildings/counters";
import { inches } from "@/data/units";
import type { BathroomFixture } from "./bathroom-placement";
import { institutionalTexture } from "./TraditionalSurfaces";
import { WallMirror } from "./EntranceDoor";

export const yellow = new MeshStandardMaterial({ color: "#ddc16b", roughness: .85 });
export const trim = new MeshStandardMaterial({ color: "#fffaf1", roughness: .62 });
const chrome = new MeshStandardMaterial({ color: "#d1d6d8", metalness: .65, roughness: .22 });
const cream = new MeshStandardMaterial({ color: "#f2ebdc", roughness: .48 });
const china = new MeshStandardMaterial({ color: "#fffdf5", roughness: .24 });
const grain = institutionalTexture(false, true);
grain.repeat.set(1, 1);
const stone = new MeshStandardMaterial({ color: "#aaa8a3", roughness: .37, map: grain });
const angles = { "z+": 0, "z-": Math.PI, "x+": Math.PI / 2, "x-": -Math.PI / 2 };
type Triple = [number, number, number];

function Panel({ at, size, paint = cream }: { at: Triple; size: Triple; paint?: MeshStandardMaterial }) {
  return <mesh position={at} material={paint} castShadow receiveShadow><boxGeometry args={size} /></mesh>;
}

export function Pipe({ at, length, radius = .013, axis = "y" }: { at: Triple; length: number; radius?: number; axis?: "x" | "y" | "z" }) {
  return <mesh castShadow receiveShadow position={at} material={chrome} rotation={[axis === "z" ? Math.PI / 2 : 0, 0, axis === "x" ? Math.PI / 2 : 0]}>
    <cylinderGeometry args={[radius, radius, length, 16]} />
  </mesh>;
}

const ledge = new MeshStandardMaterial({ color: "#ded5c4", roughness: .54, map: grain });
const bracket = new MeshStandardMaterial({ color: "#85898a", metalness: .53, roughness: .42 });
const slot = new MeshStandardMaterial({ color: "#464a4c", roughness: .75 });

export function BuiltInCounter({ fixture, supported }: { fixture: FixtureFootprint; supported: boolean }) {
  const { panels, rotation, tops } = counterGeometry(fixture, supported);
  return <group position={[fixture.x, 0, fixture.z]} rotation={[0, rotation * Math.PI / 180, 0]}>
    {panels.map(({ x, z, width, depth, bottom, top, metal }, i) =>
      <Panel key={i} at={[x, (bottom + top) / 2, z]} size={[width, top - bottom, depth]}
        paint={metal ? bracket : bottom === 0 ? china : ledge} />)}
    {panels.filter(p => p.metal && p.top - p.bottom > .5).map(rail => <group key={rail.x} position={[rail.x, 0, rail.z + rail.depth / 2]}>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} material={slot} position={[0, rail.bottom + inches(2 * i + 1), .0005]}>
        <boxGeometry args={[.006, .012, .001]} />
      </mesh>)}
      {tops.slice(1).map(({ elevation }) => <mesh key={elevation} material={bracket}
        position={[0, elevation - inches(2.5), inches(4)]} rotation={[-.32, 0, 0]}>
        <boxGeometry args={[.012, .012, inches(8.5)]} />
      </mesh>)}
    </group>)}
  </group>;
}

function Vanity({ width: w, depth: d, inside, centers }: BathroomFixture & { inside: boolean; centers: number[] }) {
  const top = .84;
  const radius = Math.min(.215, w * .3);
  const bowlDepth = .155;
  const slab = new Shape();
  slab.moveTo(-w / 2, -d / 2);
  slab.lineTo(w / 2, -d / 2);
  slab.lineTo(w / 2, d / 2);
  slab.lineTo(-w / 2, d / 2);
  slab.closePath();
  for (const x of centers) {
    const hole = new Path();
    hole.absellipse(x, 0, radius, bowlDepth, 0, 2 * Math.PI, true, 0);
    slab.holes.push(hole);
  }
  const profile = [[.02, -.16], [.09, -.15], [.15, -.13], [.19, -.08], [radius, 0],
    [radius + .012, 0], [.205, -.09], [.16, -.145], [.09, -.165], [.02, -.172]].map(([x, y]) => new Vector2(x, y));
  profile.reverse();
  return <>
    <mesh position={[0, top - .035, 0]} rotation={[-Math.PI / 2, 0, 0]} material={stone} castShadow receiveShadow>
      <extrudeGeometry args={[slab, { depth: .035, bevelEnabled: false, curveSegments: 32 }]} />
    </mesh>
    <Panel at={[0, top - .085, d / 2 - .025]} size={[w, .1, .05]} paint={stone} />
    <Panel at={[0, top + .045, .013 - d / 2]} size={[w, .09, .026]} paint={stone} />
    {centers.map(x => <group key={x} position={[x, 0, 0]}>
      <mesh receiveShadow position={[0, top, 0]} scale={[1, 1, bowlDepth / radius]} material={china}>
        <latheGeometry args={[profile, 48]} />
      </mesh>
      <Pipe at={[0, top - .165, 0]} length={.015} radius={.025} />
      <Pipe at={[0, .56, 0]} length={.21} radius={.019} />
      <mesh position={[0, .455, -.045]} rotation={[0, Math.PI / 2, Math.PI]} material={chrome}>
        <torusGeometry args={[.045, .019, 10, 20, Math.PI]} />
      </mesh>
      <Pipe at={[0, .5, -.09]} length={.09} radius={.019} />
      <Pipe at={[0, .545, -.045 - d / 4]} length={d / 2 - .09} radius={.019} axis="z" />
      <Pipe at={[0, top + .065, -.215]} length={.13} radius={.024} />
      <Pipe at={[0, top + .125, -.155]} length={.12} axis="z" radius={.017} />
      <Pipe at={[0, top + .1, -.095]} length={.05} radius={.018} />
      {[-1, 1].map(side => <group key={side} position={[side * .105, top, -.215]}>
        <Pipe at={[0, .024, 0]} length={.048} radius={.025} />
        <Pipe at={[side * .022, .05, 0]} length={.07} axis="x" radius={.011} />
    </group>)}
    </group>)}
    <Panel at={[0, 1.45, .012 - d / 2]} size={[w - .06, 1.02, .024]} paint={chrome} />
    {inside ? <group position={[0, 1.45, .024 - d / 2]}><WallMirror width={w - .08} height={1} /></group>
      : <mesh position={[0, 1.45, .025 - d / 2]}>
      <planeGeometry args={[w - .08, 1]} />
      <meshStandardMaterial color="#d4d9da" metalness={.32} roughness={.1} />
    </mesh>}
    <Panel at={[0, 2.06, .04 - d / 2]} size={[w * .68, .09, .08]} paint={chrome} />
    <mesh position={[0, 2.06, .083 - d / 2]}>
      <boxGeometry args={[w * .62, .065, .02]} />
      <meshStandardMaterial color="#fff9e9" emissive="#ffefd5" emissiveIntensity={.85} />
    </mesh>
  </>;
}

function Toilet({ depth: d }: BathroomFixture) {
  const profile = [[.028, -.25], [.095, -.21], [.14, -.14], [.18, -.04], [.18, 0], [.13, 0],
    [.116, -.065], [.08, -.13], [.03, -.155], [.028, -.25]].map(([x, y]) => new Vector2(x, y));
  return <>
    <Panel at={[0, .31, .125 - d / 2]} size={[.33, .24, .25]} paint={china} />
    <group position={[0, .43, .045]}>
      <mesh castShadow receiveShadow scale={[1, 1, 1.33]} material={china}><latheGeometry args={[profile, 48]} /></mesh>
      <mesh position={[0, -.12, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.33, 1]}>
        <circleGeometry args={[.085, 32]} /><meshStandardMaterial color="#bfcfd1" roughness={.18} />
      </mesh>
      <mesh castShadow receiveShadow rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.33, 1]} material={china}>
        <torusGeometry args={[.155, .026, 12, 44]} />
      </mesh>
      <mesh castShadow receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, .026, 0]} scale={[1, 1.33, 1]} material={cream}>
        <torusGeometry args={[.155, .018, 10, 44, Math.PI * 1.83]} />
      </mesh>
    </group>
    <Pipe at={[0, .55, .11 - d / 2]} length={.25} radius={.022} />
    <Pipe at={[0, .68, .11 - d / 2]} length={.08} radius={.047} />
    <Pipe at={[0, .73, .11 - d / 2]} length={.025} radius={.042} />
    <Pipe at={[0, .68, .055 - d / 2]} length={.11} axis="z" radius={.022} />
    <Pipe at={[0, .68, .012 - d / 2]} length={.024} axis="z" radius={.052} />
    <Pipe at={[.066, .68, .11 - d / 2]} length={.07} axis="x" radius={.009} />
  </>;
}

function Shower({ width: w, depth: d, inside, left, right, builtInHeight }: BathroomFixture & {
  inside: boolean; left: number; right: number; builtInHeight?: number;
}) {
  const span = w + left + right;
  const center = (right - left) / 2;
  const side = .056;
  const opening = w - 2 * side;
  const panelHeight = builtInHeight ? builtInHeight - .09 : 2.328;
  const rod = 2.02;
  const curtain = opening * .38;
  function pleat(geometry: PlaneGeometry) {
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i) / curtain + .5;
      const v = points.getY(i);
      points.setZ(i, .034 * Math.sin(12 * Math.PI * u + v * 2) + .01 * Math.sin(18 * v + u * 8));
    }
    geometry.computeVertexNormals();
  }
  return <>
    <Panel at={[center, .045, 0]} size={[span, .09, d]} />
    <Panel at={[0, .12, d / 2 - .035]} size={[opening, .06, .07]} paint={trim} />
    {!builtInHeight && <mesh position={[0, 1.254, .03 - d / 2]} material={[cream, cream, cream, cream, cream, yellow]} castShadow receiveShadow>
      <boxGeometry args={[opening, 2.328, .06]} />
    </mesh>}
    {[-1, 1].map(sign => {
      const gap = sign < 0 ? left : right;
      const thickness = side + gap;
      const edge = sign * opening / 2;
      return <group key={sign} position={[edge, 0, 0]}>
        {(!builtInHeight || gap > .001) && <mesh position={[sign * thickness / 2, .09 + panelHeight / 2, 0]} castShadow receiveShadow
          material={[sign > 0 ? yellow : cream, sign < 0 ? yellow : cream, cream, cream, yellow, yellow]}>
          <boxGeometry args={[thickness, panelHeight, d]} />
        </mesh>}
        <Panel at={[sign * side / 2, 1.254, d / 2 + .005]} size={[side, 2.328, .01]} paint={trim} />
        <Pipe at={[0, rod, d / 2 - .08]} length={.02} axis="x" radius={.035} />
      </group>;
    })}
    <Panel at={[builtInHeight ? 0 : center, 2.428, d / 2 - .03]} size={[builtInHeight ? opening : span, .02, .06]} paint={yellow} />
    <Panel at={[0, 2.41, d / 2 + .005]} size={[w, side, .01]} paint={trim} />
    {inside && <Panel at={[0, 2.428, builtInHeight ? 0 : -.03]} size={[opening, .02, builtInHeight ? d : d - .06]} />}
    <Pipe at={[0, .094, 0]} length={.008} radius={.047} />
    {[-1, 0, 1].map(i => <mesh key={i} position={[i * .019, .099, 0]}>
      <boxGeometry args={[.008, .002, .052]} /><meshStandardMaterial color="#555657" />
    </mesh>)}
    <group position={[opening / 2, 0, -.075]}>
      <Panel at={[-.025, 1.56, 0]} size={[.05, .95, .145]} paint={chrome} />
      <Pipe at={[-.083, 1.17, 0]} length={.066} axis="x" radius={.036} />
      <Pipe at={[-.119, 1.12, 0]} length={.12} radius={.011} />
      <Pipe at={[-.105, 1.96, 0]} length={.11} axis="x" />
      <mesh position={[-.19, 1.925, 0]} rotation={[0, 0, -.85]} material={chrome}>
        <cylinderGeometry args={[.018, .047, .095, 20]} />
      </mesh>
    </group>
    <Pipe at={[0, rod, d / 2 - .08]} length={opening} radius={.014} axis="x" />
    <group position={[(curtain - opening) / 2 + .025, 0, d / 2 - .08]}>
      <mesh position={[0, 1.08, 0]} castShadow receiveShadow>
        <planeGeometry args={[curtain, 1.78, 48, 16]} onUpdate={pleat} />
        <meshStandardMaterial color="#f5eace" side={DoubleSide} roughness={.9} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[(i / 6 - .5) * curtain, rod - .016, 0]} rotation={[0, Math.PI / 2, 0]} material={chrome}>
        <torusGeometry args={[.035, .003, 6, 12]} />
      </mesh>)}
    </group>
  </>;
}

export function oaklandShowerBounds(space: AttachedSpace, partitions: Wall[]) {
  const shower = space.fixtures.find(f => f.kind === "shower")!;
  const { x, z, width, depth } = shower;
  const points = space.walls.map(w => w.start);
  if (shower.front === "x-") {
    const backing = partitions.find(w => w.id === "vanity-back");
    return { left: x - width / 2, right: x + width / 2, top: Math.min(...points.map(p => p.z)),
      bottom: backing?.start.z ?? z + depth / 2 };
  }
  return { left: Math.min(...points.map(p => p.x)), right: x + width / 2, top: z - depth / 2, bottom: z + depth / 2 };
}

export function SuiteBathroomFixture({ fixture, space, partitions, inside, builtInHeight }: {
  fixture: BathroomFixture; space: AttachedSpace; partitions: Wall[]; inside: boolean; builtInHeight?: number;
}) {
  const { front, kind } = fixture;
  const sinks = space.fixtures.filter(f => f.kind === "sink" && f.front === front);
  const double = kind === "sink" && sinks.length === 2;
  if (double && fixture.x === sinks[1].x && fixture.z === sinks[1].z) return null;
  const width = fixture.width;
  const depth = double ? sinks[0].depth + sinks[1].depth : fixture.depth;
  const z = double ? sinks[0].z + sinks[1].depth / 2 : fixture.z;
  const centers = double ? sinks.map(f => f.z - z) : [0];
  const sideways = front.startsWith("x");
  const axis = sideways ? "x" : "z", sign = front.endsWith("+") ? 1 : -1;
  const localDepth = sideways ? width : depth;
  const along = sideways ? "z" : "x";
  const walls = [...space.walls, ...partitions];
  function wallGap(normal: "x" | "z", direction: number, extent: number) {
    const tangent = normal === "x" ? "z" : "x";
    const distances = walls.filter(w => w.start[normal] === w.end[normal] &&
      Math.min(w.start[tangent], w.end[tangent]) <= fixture[tangent] &&
      Math.max(w.start[tangent], w.end[tangent]) >= fixture[tangent])
      .map(w => direction * (w.start[normal] - fixture[normal]) - extent / 2 -
        (partitions.includes(w) ? w.thickness / 2 : 0));
    return Math.min(...distances.filter(distance => distance >= -.001));
  }
  const gap = wallGap(axis, -sign, localDepth);
  const extension = kind === "shower" && Number.isFinite(gap) ? Math.max(0, gap) : 0;
  const shift = extension / 2 || (gap < .06 ? gap : 0);
  const size = { ...fixture, width: sideways ? depth : width, depth: localDepth + extension };
  const rightDirection = sideways ? -sign : sign;
  const enclosure = builtInHeight && kind === "shower" ? oaklandShowerBounds(space, partitions) : undefined;
  function sideGap(direction: number) {
    if (enclosure) {
      const edge = sideways ? (direction < 0 ? enclosure.top : enclosure.bottom)
        : (direction < 0 ? enclosure.left : enclosure.right);
      return Math.max(0, direction * (edge - fixture[along]) - size.width / 2);
    }
    const distance = wallGap(along, direction, size.width);
    // A distant partition can sit beyond the vanity rather than beside the shower.
    return distance <= size.width / 2 ? Math.max(0, distance) : 0;
  }
  return <group position={[fixture.x - (sideways ? sign * shift : 0), 0, z - (sideways ? 0 : sign * shift)]} rotation={[0, angles[front], 0]}>
    {kind === "sink" ? <Vanity {...size} centers={centers} inside={inside} /> : kind === "toilet" ? <Toilet {...size} /> :
      <Shower {...size} inside={inside} builtInHeight={builtInHeight} left={sideGap(-rightDirection)} right={sideGap(rightDirection)} />}
  </group>;
}
