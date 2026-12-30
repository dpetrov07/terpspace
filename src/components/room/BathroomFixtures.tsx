import type { BathroomFixture } from "./bathroom-placement";
import { finishedFloor, inches } from "@/data/units";
import { RoundedBox } from "@react-three/drei";

const angles = { "z+": 0, "z-": Math.PI, "x+": Math.PI / 2, "x-": -Math.PI / 2 };
const showerSurface = inches(1.1);

export function BathroomFixtureModel({ fixture }: { fixture: BathroomFixture }) {
  const { kind, width, depth } = fixture;
  const trayWidth = width - inches(1.5);
  const trayOffset = -(fixture.partitionSide ?? 1) * inches(0.75);
  return <group position={[fixture.x, finishedFloor, fixture.z]} rotation={[0, angles[fixture.front], 0]}>
    {kind === "toilet" && <>
      <RoundedBox castShadow receiveShadow position={[0, inches(14.5), -depth / 2 + inches(4.5)]} args={[width - inches(1), inches(29), inches(9)]} radius={inches(0.8)} smoothness={2}><meshStandardMaterial color="#f6f6f2" roughness={0.28} /></RoundedBox>
      <mesh castShadow receiveShadow position={[0, inches(8), inches(4)]} scale={[inches(7), inches(8), inches(11)]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#f6f6f2" roughness={0.28} /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(16), inches(4)]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.5, 1]}><torusGeometry args={[inches(5.3), inches(1.1), 8, 24]} /><meshStandardMaterial color="#fcfcfa" roughness={0.3} /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(16), inches(4)]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.5, 1]}><circleGeometry args={[inches(4.3), 20]} /><meshStandardMaterial color="#91adb1" /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(29.5), -depth / 2 + inches(5)]}><boxGeometry args={[width, inches(1), inches(10)]} /><meshStandardMaterial color="#ecece8" roughness={0.4} /></mesh>
    </>}
    {kind === "sink" && <>
      <mesh castShadow receiveShadow position={[0, inches(30), 0]}><boxGeometry args={[width, inches(5), depth]} /><meshStandardMaterial color="#f6f6f2" roughness={0.25} /></mesh>
      <mesh receiveShadow position={[0, inches(32.57), inches(1)]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.74, 1]}><circleGeometry args={[width * 0.28, 24]} /><meshStandardMaterial color="#97b1b5" roughness={0.48} /></mesh>
      <mesh receiveShadow position={[0, inches(32.75), inches(1)]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.74, 1]}><torusGeometry args={[width * 0.29, inches(0.45), 8, 24]} /><meshStandardMaterial color="#fcfcfa" roughness={0.25} /></mesh>
      <mesh receiveShadow position={[0, inches(32.62), inches(1)]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[inches(0.55), 12]} /><meshStandardMaterial color="#829394" metalness={0.45} roughness={0.45} /></mesh>
      <mesh receiveShadow position={[0, inches(35), -depth / 2 + inches(3)]}><cylinderGeometry args={[inches(0.4), inches(0.4), inches(8), 8]} /><meshStandardMaterial color="#aebcbd" metalness={0.7} roughness={0.22} /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(39), -depth / 2 + inches(5)]}><boxGeometry args={[inches(4), inches(0.7), inches(4)]} /><meshStandardMaterial color="#aebcbd" metalness={0.7} roughness={0.22} /></mesh>
      <mesh receiveShadow position={[0, inches(62), -depth / 2 + inches(0.1)]}><boxGeometry args={[width - inches(2), inches(28), inches(0.45)]} /><meshStandardMaterial color="#d5dcdb" metalness={0.2} roughness={0.55} /></mesh>
      <mesh receiveShadow position={[0, inches(62), -depth / 2 + inches(0.4)]}><boxGeometry args={[width - inches(3), inches(27), inches(0.15)]} /><meshStandardMaterial color="#afc4c7" metalness={0.65} roughness={0.15} /></mesh>
    </>}
    {kind === "shower" && <>
      <mesh castShadow receiveShadow position={[trayOffset, inches(0.5), 0]}><boxGeometry args={[trayWidth, inches(1), depth]} /><meshStandardMaterial color="#cad8d8" roughness={0.85} /></mesh>
      <mesh receiveShadow position={[trayOffset, inches(1.05), 0]}><boxGeometry args={[trayWidth - inches(2), inches(0.1), depth - inches(2)]} /><meshStandardMaterial color="#dbe5e2" roughness={0.88} /></mesh>
      <mesh receiveShadow position={[trayOffset, showerSurface + inches(0.75), depth / 2 - inches(0.5)]}><boxGeometry args={[trayWidth, inches(1.5), inches(1)]} /><meshStandardMaterial color="#aebfbd" roughness={0.78} /></mesh>
      <mesh receiveShadow position={[trayOffset, showerSurface + (inches(82) - showerSurface) / 2, -depth / 2 + inches(0.15)]}><boxGeometry args={[trayWidth, inches(82) - showerSurface, inches(0.3)]} /><meshStandardMaterial color="#d7e2df" roughness={0.9} /></mesh>
      <mesh receiveShadow position={[trayOffset, showerSurface + inches(0.04), 0]}><cylinderGeometry args={[inches(1.6), inches(1.6), inches(0.08), 20]} /><meshStandardMaterial color="#879899" metalness={0.5} roughness={0.4} /></mesh>
      {[-1, 0, 1].map((slot) => <mesh key={slot} position={[trayOffset + slot * inches(0.65), showerSurface + inches(0.09), 0]}><boxGeometry args={[inches(0.18), inches(0.02), inches(1.7)]} /><meshStandardMaterial color="#485a5b" roughness={0.6} /></mesh>)}
      <mesh receiveShadow position={[0, inches(46), -depth / 2 + inches(0.55)]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[inches(1.8), inches(1.8), inches(0.5), 12]} /><meshStandardMaterial color="#aab9ba" metalness={0.55} roughness={0.4} /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(78), -depth / 2 + inches(0.6)]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[inches(1.2), inches(1.2), inches(0.35), 12]} /><meshStandardMaterial color="#aab9ba" metalness={0.55} roughness={0.4} /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(78), -depth / 2 + inches(2.4)]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[inches(0.4), inches(0.4), inches(3.6), 8]} /><meshStandardMaterial color="#aab9ba" metalness={0.55} roughness={0.4} /></mesh>
      <mesh castShadow receiveShadow position={[0, inches(78), -depth / 2 + inches(4.4)]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[inches(2.5), inches(2.5), inches(0.5), 16]} /><meshStandardMaterial color="#b9c6c6" metalness={0.55} roughness={0.35} /></mesh>
    </>}
  </group>;
}
