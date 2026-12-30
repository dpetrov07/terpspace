import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera, Vector3 } from "three";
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
  const compact = size.width <= 700 || size.width < size.height;
  const aspect = fitOnResize ? size.width / size.height : null;
  const portrait = size.width < size.height;
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !size.width || !size.height) return;
    camera.fov = 45;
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
    camera.position.copy(target).addScaledVector(direction, distance * (compact && !fitOnResize ? 1.02 : padding));
    camera.updateProjectionMatrix();
  }, [camera, room.id, aspect, compact, portrait, view, resetKey, padding]);
  return null;
}
