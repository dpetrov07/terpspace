import { useEffect, useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { DirectionalLight, PerspectiveCamera, Vector3 } from "three";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";

function entranceOutward(room: Room) {
  const entry = room.openings.find((opening) => opening.kind === "door")!;
  const wall = room.walls.find((wall) => wall.id === entry.wallId)!;
  const dx = wall.end.x - wall.start.x, dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz);
  return new Vector3(dz / length, 0, -dx / length);
}

export function FitCamera({ room, view, resetKey, padding, fitOnResize }: { room: Room; view: "perspective" | "top"; resetKey: number; padding: number; fitOnResize: boolean }) {
  const { camera, size } = useThree();
  const aspect = fitOnResize ? size.width / size.height : null;
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const bounds = roomBounds(room);
    const target = new Vector3(bounds.centerX, room.height * 0.4, bounds.centerZ);
    const outward = entranceOutward(room);
    const direction = view === "top" ? new Vector3(0, 1, 0) : outward.clone().add(new Vector3(0, 0.65, 0)).normalize();
    camera.up.set(0, 1, 0);
    camera.zoom = 1;
    camera.position.copy(target).add(direction);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const halfVertical = Math.tan(camera.fov * Math.PI / 360);
    const halfHorizontal = halfVertical * size.width / size.height;
    let distance = 0;
    for (const x of [-bounds.width / 2, bounds.width / 2]) for (const z of [-bounds.depth / 2, bounds.depth / 2]) for (const y of [0, room.height]) {
      const corner = new Vector3(x, y - target.y, z);
      distance = Math.max(distance, Math.abs(corner.dot(right)) / halfHorizontal + corner.dot(direction), Math.abs(corner.dot(up)) / halfVertical + corner.dot(direction));
    }
    camera.position.copy(target).addScaledVector(direction, distance * padding);
    camera.updateProjectionMatrix();
  }, [camera, room.id, aspect, view, resetKey, padding]);
  return null;
}

export function Daylight({ room }: { room: Room }) {
  const { scene } = useThree();
  const light = useRef<DirectionalLight>(null);
  const bounds = roomBounds(room);
  const span = Math.max(bounds.width, bounds.depth);
  const outward = entranceOutward(room);
  const side = new Vector3(outward.z, 0, -outward.x);
  useEffect(() => {
    if (!light.current) return;
    const target = light.current.target;
    target.position.set(bounds.centerX, 0, bounds.centerZ);
    scene.add(target);
    return () => { scene.remove(target); };
  }, [scene, room.id, bounds.centerX, bounds.centerZ]);
  return <directionalLight ref={light} position={[bounds.centerX + (side.x - outward.x) * span, room.height * 3, bounds.centerZ + (side.z - outward.z) * span]} color="#fff4df" intensity={2.25} castShadow shadow-mapSize={[1024, 1024]} shadow-radius={4} shadow-bias={-0.0002} shadow-normalBias={0.01} shadow-camera-left={-span * 1.5} shadow-camera-right={span * 1.5} shadow-camera-top={span * 1.5} shadow-camera-bottom={-span * 1.5} shadow-camera-near={0.1} shadow-camera-far={span * 8} />;
}
