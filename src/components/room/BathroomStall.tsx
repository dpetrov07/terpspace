import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { DirectionalLight, Group, MathUtils, MeshStandardMaterial } from "three";
import type { Opening, Wall } from "@/data/room";
import { stallGeometry } from "@/data/room-geometry";
import { inches } from "@/data/units";

const beige = new MeshStandardMaterial({ color: "#e2d7bf", roughness: .64 });
const metal = new MeshStandardMaterial({ color: "#c2c1b9", metalness: .5, roughness: .35 });
const steel = new MeshStandardMaterial({ color: "#9da0a1", metalness: .65, roughness: .28 });
const bottom = inches(12), height = inches(58), rail = inches(80);
const postWidth = inches(2.5);

export function BathroomStall({ wall, opening, angles, walking, disabled }: {
  wall: Wall; opening: Opening; angles: Record<string, number>; walking: boolean; disabled: boolean;
}) {
  const { length, rotation, hinge, width, direction, depth, pivot, open, center } = stallGeometry(wall, opening);
  const [opened, setOpened] = useState(false);
  const leaf = useRef<Group>(null);
  const left = opening.offset - opening.width / 2, right = opening.offset + opening.width / 2;
  const posts = [[Math.max(0, left - postWidth), left], [right, Math.min(length, right + postWidth)]];
  const panels = [[0, posts[0][0]], [posts[1][1], length]];
  useFrame(({ invalidate, scene }, dt) => {
    const door = leaf.current;
    if (!door) return;
    const target = opened ? open : 0;
    if (door.rotation.y === target) return;
    const next = MathUtils.damp(door.rotation.y, target, 12, dt);
    door.rotation.y = Math.abs(target - next) < .002 ? target : next;
    angles[opening.id] = door.rotation.y;
    if (walking) {
      const light = scene.children.find(node => node instanceof DirectionalLight);
      if (light instanceof DirectionalLight) light.shadow.needsUpdate = true;
    }
    invalidate();
  });

  return <group position={[wall.start.x, 0, wall.start.z]} rotation={[0, rotation, 0]}>
    <mesh material={metal} position={[length / 2, rail, 0]} castShadow>
      <boxGeometry args={[length, inches(1.5), inches(2.5)]} />
    </mesh>
    {[0, length].map(x => <mesh key={x} position={[x === 0 ? .009 : length - .009, rail, 0]} material={steel}>
      <boxGeometry args={[.018, .06, .076]} />
    </mesh>)}
    {posts.map(([start, end]) => <group key={start} position={[(start + end) / 2, 0, 0]}>
      <mesh material={metal} position={[0, rail / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[end - start, rail, inches(1.75)]} />
      </mesh>
      <mesh material={steel} position={[0, .045, 0]}>
        <boxGeometry args={[end - start, .09, inches(2)]} />
      </mesh>
    </group>)}
    {panels.map(([start, end]) => end > start && <group key={start}>
      <mesh material={beige} position={[(start + end) / 2, bottom + height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[end - start, height, depth]} />
      </mesh>
      <mesh material={metal} position={[start === 0 ? .009 : length - .009, bottom + height / 2, 0]}>
        <boxGeometry args={[.018, height, depth + .009]} />
      </mesh>
    </group>)}
    {[.12, height / 2, height - .12].map(y => <group key={y} position={[hinge, bottom + y, pivot]}>
      <mesh material={steel}><cylinderGeometry args={[.012, .012, .14, 16]} /></mesh>
      <mesh material={metal}><cylinderGeometry args={[.013, .013, .007, 16]} /></mesh>
      <mesh material={metal} position={[-direction * .018, -.035, 0]}>
        <boxGeometry args={[.036, .068, .008]} />
      </mesh>
    </group>)}
    <group ref={leaf} position={[hinge, bottom, pivot]} rotation={[0, angles[opening.id] ?? 0, 0]}
      onClick={event => {
        if (disabled || event.delta > 4) return;
        event.stopPropagation();
        setOpened(value => !value);
      }}>
      <mesh material={beige} position={[center, height / 2, -pivot]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
      </mesh>
      {[.12, height / 2, height - .12].map(y => <group key={y} position={[direction * .021, y + .035, 0]}>
        <mesh material={metal}><boxGeometry args={[.042, .068, .008]} /></mesh>
        {[-.02, 0, .02].map(offset => <mesh key={offset} material={steel} position={[0, offset, Math.sign(pivot) * .005]}>
          <cylinderGeometry args={[.003, .003, .002, 8]} />
        </mesh>)}
      </group>)}
      {[-1, 1].map(side => <group key={side} position={[direction * (width - .04), height / 2, -pivot + side * depth / 2]}>
        <mesh material={steel} position={[0, 0, side * .035]}>
          <boxGeometry args={[.012, .13, .012]} />
        </mesh>
        {[-1, 1].map(end => <mesh key={end} material={steel} position={[0, end * .058, side * .0175]}>
          <boxGeometry args={[.012, .012, .035]} />
        </mesh>)}
      </group>)}
    </group>
  </group>;
}
