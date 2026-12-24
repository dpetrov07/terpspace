import type { FixtureFootprint, Room } from "@/data/room";
import { traditionalHalls } from "@/data/buildings/traditional";
import { inches } from "@/data/units";
import { closetRackFront } from "@/lib/furniture-placement";

export function FixtureModel({ fixture, room }: { fixture: FixtureFootprint; room: Room }) {
  if (fixture.kind === "hvac" && traditionalHalls[room.buildingId]) {
    const { width, depth } = fixture;
    const base = inches(2), height = inches(26), top = inches(1.25);
    const vent = width * .46;
    return <group position={[fixture.x, 0, fixture.z]}>
      <mesh position={[0, base / 2, -depth * .1]}>
        <boxGeometry args={[width - inches(2), base, depth * .8]} />
        <meshStandardMaterial color="#494844" />
      </mesh>
      <mesh castShadow receiveShadow position={[0, (height + base - top) / 2, 0]}>
        <boxGeometry args={[width, height - base - top, depth]} />
        <meshStandardMaterial color="#c8c5b7" roughness={.66} />
      </mesh>
      {[-1, 1].map(side => <mesh key={side} position={[side * (width + vent) / 4, height - top / 2, 0]}>
        <boxGeometry args={[(width - vent) / 2, top, depth]} />
        <meshStandardMaterial color="#dddace" />
      </mesh>)}
      <mesh position={[0, height - top * .65, 0]}>
        <boxGeometry args={[vent, top * .7, depth]} />
        <meshStandardMaterial color="#454743" />
      </mesh>
      {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[(i - 11.5) * vent / 24, height - top * .15, 0]}>
        <boxGeometry args={[vent / 80, top * .3, depth]} />
        <meshStandardMaterial color="#bdbcb2" />
      </mesh>)}
    </group>;
  }
  if (fixture.kind === "hvac") {
    const height = inches(fixture.name === "Fan coil" ? 26 : 20);
    return <group position={[fixture.x, 0, fixture.z]}>
      <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
        <boxGeometry args={[fixture.width, height, fixture.depth]} />
        <meshStandardMaterial color="#d6d5cc" roughness={.62} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, height - inches(2 + i * .64), fixture.depth / 2 + .001]}>
        <boxGeometry args={[fixture.width - inches(3), inches(.24), .002]} />
        <meshStandardMaterial color="#747770" />
      </mesh>)}
      <mesh position={[0, height + .001, 0]}>
        <boxGeometry args={[fixture.width - inches(3), .002, fixture.depth * .6]} />
        <meshStandardMaterial color="#8b8d86" />
      </mesh>
    </group>;
  }
  if (!fixture.kind) {
    const front = closetRackFront(fixture, room);
    const sideways = front.startsWith("x"), width = sideways ? fixture.depth : fixture.width, depth = sideways ? fixture.width : fixture.depth;
    const angle = { "z-": 0, "z+": Math.PI, "x-": Math.PI / 2, "x+": -Math.PI / 2 }[front];
    const shelfDepth = Math.min(depth - inches(2), inches(16));
    const shelfBack = depth / 2 - inches(1), shelfFront = shelfBack - shelfDepth;
    if (traditionalHalls[room.buildingId]) {
      const split = room.intendedOccupancy === 2;
      return <group position={[fixture.x, 0, fixture.z]} rotation={[0, angle, 0]}>
        {split && <mesh castShadow receiveShadow position={[0, room.height / 2, 0]}>
          <boxGeometry args={[inches(.85), room.height, depth - inches(1)]} />
          <meshStandardMaterial color="#e9e7dd" />
        </mesh>}
        {[64, 77].map(y => <mesh key={y} castShadow receiveShadow position={[0, inches(y), (shelfFront + shelfBack) / 2]}>
          <boxGeometry args={[width - inches(.5), inches(.85), shelfDepth]} />
          <meshStandardMaterial color="#e7e3dc" roughness={.75} />
        </mesh>)}
        <mesh position={[0, inches(60), shelfFront + inches(2)]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[inches(.55), inches(.55), width - inches(1), 16]} />
          <meshStandardMaterial color="#b3b6b6" metalness={.5} roughness={.42} />
        </mesh>
      </group>;
    }
    const railZ = shelfBack + inches(0.25);
    const wires = Math.max(4, Math.floor(width / inches(4)));
    return <group position={[fixture.x, 0, fixture.z]} rotation={[0, angle, 0]}>
      {[-1, 1].map((side) => <group key={side} position={[side * width * 0.3, 0, railZ]}>
        <mesh position={[0, inches(35), 0]}><boxGeometry args={[inches(1), inches(70), inches(0.4)]} /><meshStandardMaterial color="#c8cece" metalness={0.35} roughness={0.58} /></mesh>
        {[0, 1, 2, 3, 4, 5].map((slot) => <mesh key={slot} position={[0, inches(47 + slot * 4), -inches(0.21)]}><boxGeometry args={[inches(0.3), inches(0.8), inches(0.08)]} /><meshStandardMaterial color="#8d999b" /></mesh>)}
        <mesh position={[0, inches(63.65), (shelfFront - railZ) / 2]}><boxGeometry args={[inches(0.5), inches(0.5), railZ - shelfFront]} /><meshStandardMaterial color="#c6cccc" /></mesh>
        <mesh position={[0, inches(60.3), shelfFront + inches(1) - railZ]}>
          <boxGeometry args={[inches(.5), inches(6.7), inches(.65)]} />
          <meshStandardMaterial color="#c6cccc" metalness={.3} roughness={.5} />
        </mesh>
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
