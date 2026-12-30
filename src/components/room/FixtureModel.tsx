import { RoundedBox } from "@react-three/drei";
import type { FixtureFootprint, Room } from "@/data/room";
import { traditionalHalls } from "@/data/buildings/traditional";
import { inches } from "@/data/units";
import { closetRackFront } from "@/lib/furniture-placement";
import { BuiltInCounter } from "./SuiteFixtures";
import { suiteHalls } from "@/data/buildings/suite";
import { ContactShadow } from "./TraditionalSurfaces";
import { MeshStandardMaterial } from "three";

const closetPaint = new MeshStandardMaterial({ color: "#eeeae1", roughness: .77 });
const closetTrim = new MeshStandardMaterial({ color: "#faf8f1", roughness: .57 });
const closetSteel = new MeshStandardMaterial({ color: "#b9babc", roughness: .42, metalness: .45 });

export function FixtureModel({ fixture, room }: { fixture: FixtureFootprint; room: Room }) {
  if (fixture.kind === "counter") return <BuiltInCounter fixture={fixture} supported={room.buildingId === "prince-frederick"} />;
  if (fixture.kind === "hvac" && traditionalHalls[room.buildingId]) {
    const { width, depth } = fixture;
    const base = inches(2), height = inches(26), top = inches(1.25);
    const vent = width * .46;
    return <group position={[fixture.x, 0, fixture.z]}>
      <mesh receiveShadow position={[0, base / 2, -depth * .1]}>
        <boxGeometry args={[width - inches(2), base, depth * .8]} />
        <meshStandardMaterial color="#494844" />
      </mesh>
      <RoundedBox castShadow receiveShadow position={[0, (height + base - top) / 2, 0]}
        args={[width, height - base - top, depth]} radius={inches(.22)} smoothness={1} bevelSegments={1}>
        <meshStandardMaterial color="#c8c5b7" roughness={.56} />
      </RoundedBox>
      <mesh receiveShadow position={[0, height - top - inches(.5), depth / 2]}>
        <boxGeometry args={[width - inches(1), inches(.12), inches(.06)]} />
        <meshStandardMaterial color="#89877d" />
      </mesh>
      {[-1, 1].map(side => <mesh receiveShadow key={side} position={[side * (width + vent) / 4, height - top / 2, 0]}>
        <boxGeometry args={[(width - vent) / 2, top, depth]} />
        <meshStandardMaterial color="#dddace" />
      </mesh>)}
      <mesh receiveShadow position={[0, height - top * .65, 0]}>
        <boxGeometry args={[vent, top * .7, depth]} />
        <meshStandardMaterial color="#313330" />
      </mesh>
      {Array.from({ length: 24 }, (_, i) => <mesh receiveShadow key={i} position={[(i - 11.5) * vent / 24, height - top * .15, 0]}>
        <boxGeometry args={[vent / 80, top * .3, depth]} />
        <meshStandardMaterial color="#c8c7bd" />
      </mesh>)}
    </group>;
  }
  if (fixture.kind === "hvac") {
    const height = inches(fixture.name === "Fan coil" ? 26 : 20);
    return <group position={[fixture.x, 0, fixture.z]}>
      <RoundedBox castShadow receiveShadow position={[0, height / 2, 0]}
        args={[fixture.width, height, fixture.depth]} radius={inches(.22)} smoothness={1} bevelSegments={1}>
        <meshStandardMaterial color="#d6d5cc" roughness={.56} />
      </RoundedBox>
      {Array.from({ length: 7 }, (_, i) => <mesh receiveShadow key={i} position={[0, height - inches(2 + i * .64), fixture.depth / 2 + .001]}>
        <boxGeometry args={[fixture.width - inches(3), inches(.24), .002]} />
        <meshStandardMaterial color="#555956" />
      </mesh>)}
      <mesh receiveShadow position={[0, height + .001, 0]}>
        <boxGeometry args={[fixture.width - inches(3), .002, fixture.depth * .6]} />
        <meshStandardMaterial color="#8b8d86" />
      </mesh>
    </group>;
  }
  if (!fixture.kind) {
    const front = suiteHalls[room.buildingId] && fixture.front || closetRackFront(fixture, room);
    const sideways = front.startsWith("x"), width = sideways ? fixture.depth : fixture.width, depth = sideways ? fixture.width : fixture.depth;
    const angle = { "z-": 0, "z+": Math.PI, "x-": Math.PI / 2, "x+": -Math.PI / 2 }[front];
    const shelfDepth = Math.min(depth - inches(2), inches(16));
    const shelfBack = depth / 2 - (suiteHalls[room.buildingId] || traditionalHalls[room.buildingId] ? 0 : inches(1)), shelfFront = shelfBack - shelfDepth;
    if (traditionalHalls[room.buildingId]) {
      const split = room.intendedOccupancy === 2;
      const casing = inches(1.5);
      return <group position={[fixture.x, 0, fixture.z]} rotation={[0, angle, 0]}>
        <ContactShadow width={width} depth={depth} />
        <mesh castShadow receiveShadow material={closetTrim} position={[0, room.height - casing / 2, -depth / 2 + casing / 2]}>
          <boxGeometry args={[width, casing, casing]} />
        </mesh>
        {[-1, 1].map(side => <mesh key={side} castShadow receiveShadow material={closetTrim} position={[side * (width - casing) / 2, (room.height - casing) / 2, -depth / 2 + casing / 2]}>
          <boxGeometry args={[casing, room.height - casing, casing]} />
        </mesh>)}
        {split && <mesh castShadow receiveShadow material={closetPaint} position={[0, room.height / 2, 0]}>
          <boxGeometry args={[inches(.85), room.height, depth]} />
        </mesh>}
        {[64, 77].map(y => <group key={y} position={[0, inches(y), 0]}>
          <RoundedBox castShadow receiveShadow position={[0, 0, (shelfFront + shelfBack) / 2]}
            args={[width, inches(.85), shelfDepth]} radius={inches(.09)} smoothness={1} bevelSegments={1} material={closetPaint} />
          <mesh receiveShadow material={closetTrim} position={[0, -inches(1.1), shelfBack - inches(.5)]}>
            <boxGeometry args={[width, inches(1.35), inches(1)]} />
          </mesh>
        </group>)}
        <mesh castShadow receiveShadow material={closetSteel} position={[0, inches(60), shelfFront + inches(2)]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[inches(.55), inches(.55), width, 16]} />
        </mesh>
        {[-1, 1].map(side => <mesh key={side} material={closetSteel} position={[side * (width / 2 - inches(.35)), inches(60), shelfFront + inches(2)]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[inches(1.1), inches(1.1), inches(.7), 16]} />
        </mesh>)}
      </group>;
    }
    const railZ = shelfBack + inches(suiteHalls[room.buildingId] ? -.2 : .25);
    const wires = Math.max(4, Math.floor(width / inches(4)));
    return <group position={[fixture.x, 0, fixture.z]} rotation={[0, angle, 0]}>
      {suiteHalls[room.buildingId] && <ContactShadow width={width} depth={depth} />}
      {[-1, 1].map((side) => <group key={side} position={[side * width * 0.3, 0, railZ]}>
        <mesh receiveShadow position={[0, inches(35), 0]}><boxGeometry args={[inches(1), inches(70), inches(0.4)]} /><meshStandardMaterial color="#c8cece" metalness={0.35} roughness={0.58} /></mesh>
        {[0, 1, 2, 3, 4, 5].map((slot) => <mesh receiveShadow key={slot} position={[0, inches(47 + slot * 4), -inches(0.21)]}><boxGeometry args={[inches(0.3), inches(0.8), inches(0.08)]} /><meshStandardMaterial color="#8d999b" /></mesh>)}
        <mesh receiveShadow position={[0, inches(63.65), (shelfFront - railZ) / 2]}><boxGeometry args={[inches(0.5), inches(0.5), railZ - shelfFront]} /><meshStandardMaterial color="#c6cccc" /></mesh>
        <mesh receiveShadow position={[0, inches(60.3), shelfFront + inches(1) - railZ]}>
          <boxGeometry args={[inches(.5), inches(6.7), inches(.65)]} />
          <meshStandardMaterial color="#c6cccc" metalness={.3} roughness={.5} />
        </mesh>
      </group>)}
      {[shelfFront, shelfBack].map((z) => <mesh receiveShadow key={z} position={[0, inches(64), z]}><boxGeometry args={[width - inches(1), inches(0.35), inches(0.4)]} /><meshStandardMaterial color="#d4d9d8" metalness={0.3} roughness={0.55} /></mesh>)}
      {Array.from({ length: wires + 1 }, (_, index) => <mesh receiveShadow key={index} position={[-width / 2 + inches(0.5) + index * (width - inches(1)) / wires, inches(64), (shelfFront + shelfBack) / 2]}><boxGeometry args={[inches(0.25), inches(0.25), shelfDepth]} /><meshStandardMaterial color="#d4d9d8" metalness={0.3} roughness={0.55} /></mesh>)}
      <mesh castShadow receiveShadow position={[0, inches(57), shelfFront + inches(1)]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[inches(0.45), inches(0.45), width - inches(1), 8]} /><meshStandardMaterial color="#b7c0c1" metalness={0.45} roughness={0.45} /></mesh>
    </group>;
  }
  return (
    <group position={[fixture.x, 0.015, fixture.z]}>
      {fixture.kind === "toilet" ? <mesh scale={[fixture.width / 2, 0.015, fixture.depth / 2]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#f5f3ec" />
      </mesh> : <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[fixture.width, fixture.depth]} />
        <meshStandardMaterial color={fixture.kind === "shower" ? "#a9d2df" : "#f5f3ec"} />
      </mesh>}
      {fixture.kind !== "shower" && <mesh receiveShadow position={[0, 0.018, 0]} scale={[fixture.width * 0.34, 0.018, fixture.depth * 0.3]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#9bc7d7" />
      </mesh>}
    </group>
  );
}
