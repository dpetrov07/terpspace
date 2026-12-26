import { track } from "@/lib/analytics";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { openingRect, walkingClearance } from "@/lib/furniture-placement";

export type WalkOptions = {
  intro: boolean;
  playing: boolean;
  onEnter: () => void;
  onFallback: () => void;
};

export function FirstPerson({ room, showFurniture, tour, stallAngles, keys, wake }: { keys: RefObject<Set<string>>; wake: RefObject<(() => void) | null>; stallAngles: Record<string, number>; tour?: WalkOptions; room: Room; showFurniture: boolean }) {
  const { intro, playing = true, onEnter } = tour ?? {};
  const home = !!tour;
  const { camera, gl, size, invalidate } = useThree();
  useLayoutEffect(() => { wake.current = invalidate; }, [wake, invalidate]);
  const elapsed = useRef(0);
  const clear = useMemo(() => walkingClearance(room, showFurniture, stallAngles), [room.walls, room.defaultLayout.furniture, showFurniture, stallAngles]);
  const path = useMemo(() => {
    const door = room.openings.find(o => o.id === "door") ?? room.openings.find(o => o.kind === "door")!;
    const threshold = openingRect(room, door.id, 0);
    const inside = openingRect(room, door.id, 2);
    const direction = new Vector3(inside.x - threshold.x, 0, inside.z - threshold.z);
    const eye = new Vector3(threshold.x, 1.56, threshold.z);
    const start = eye.clone().addScaledVector(direction, -1.89);
    const end = eye.clone();
    // Follow the clear aisle from the door, even in rooms with an offset entrance.
    for (let step = 5; step <= (home ? 30 : 17); step++) {
      const p = eye.clone().addScaledVector(direction, step * .05);
      if (!clear(p)) break;
      end.copy(p);
    }
    if (!clear(end)) {
      const b = roomBounds(room);
      for (let x = b.centerX - b.width / 2; x < b.centerX + b.width / 2; x += .12) {
        for (let z = b.centerZ - b.depth / 2; z < b.centerZ + b.depth / 2; z += .12) {
          if (clear({ x, z }) && (!clear(end) || Math.hypot(x - eye.x, z - eye.z) < end.distanceTo(eye))) end.set(x, eye.y, z);
        }
      }
    }
    return { start, end, yaw: Math.atan2(-direction.x, -direction.z) };
  }, [clear, room.walls, home]);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const fov = MathUtils.radToDeg(2 * Math.atan(1.02 * size.height / size.width));
    // Keep even the edges of wide screens facing into the room.
    camera.fov = MathUtils.clamp(fov, home ? 0 : 53, 78);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, home, invalidate]);

  useLayoutEffect(() => {
    camera.position.copy(intro ? path.start : path.end);
    camera.rotation.set(intro ? -.228 : -.155, path.yaw, 0, "YXZ");
    invalidate();
  }, [camera, path, intro, invalidate]);

  useLayoutEffect(() => {
    if (home && playing) invalidate();
  }, [home, playing, invalidate]);

  useEffect(() => {
    if (intro || !playing) return;
    const canvas = gl.domElement;
    let drag: PointerEvent | undefined;
    let used = false;
    function engage(input: "keyboard" | "look") {
      if (used) return;
      if (home) track("home_look", {});
      else track("walk_used", { input });
      used = true;
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = e;
    }
    function move(e: PointerEvent) {
      if (drag?.pointerId !== e.pointerId || !canvas.hasPointerCapture(e.pointerId)) return;
      engage("look");
      const speed = 1.8 / Math.max(320, canvas.clientWidth);
      camera.rotation.y += (e.clientX - drag.clientX) * speed;
      if (home) camera.rotation.y = MathUtils.clamp(camera.rotation.y, path.yaw - .48, path.yaw + .48);
      const pitch = camera.rotation.x + (e.clientY - drag.clientY) * speed;
      camera.rotation.x = home ? MathUtils.clamp(pitch, -.38, .18) : MathUtils.clamp(pitch, -1.42, 1.42);
      drag = e;
      invalidate();
    }
    function key(e: KeyboardEvent) {
      if (e.type === "keyup") return void keys.current.delete(e.code);
      if (!/^Key[WASD]$/.test(e.code) || e.ctrlKey || e.metaKey || e.altKey ||
          (e.target instanceof HTMLElement && e.target.closest("input,select,textarea,dialog,[contenteditable]"))) return;
      engage("keyboard");
      keys.current.add(e.code);
      invalidate();
    }
    function stop() { keys.current.clear(); drag = undefined; }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [camera, gl, intro, playing, home, path.yaw, invalidate]);

  useFrame(({ frameloop }, dt) => {
    if (frameloop === "never" || !playing) return;
    if (intro) {
      elapsed.current += Math.min(dt, .08);
      const t = MathUtils.smootherstep(elapsed.current, 0, 2.65);
      camera.position.lerpVectors(path.start, path.end, t);
      camera.position.y += .012 * Math.sin(Math.PI * t) * Math.sin(8 * Math.PI * t);
      camera.rotation.x = -.228 + .073 * t;
      if (t < 1) invalidate();
      else onEnter?.();
      return;
    }
    if (!keys.current.size) return;
    const pressed = (letter: string) => Number(keys.current.has("Key" + letter));
    const x = pressed("D") - pressed("A"), z = pressed("S") - pressed("W");
    const step = 1.65 * Math.min(dt, .05) / Math.max(1, Math.hypot(x, z));
    const c = Math.cos(camera.rotation.y), s = Math.sin(camera.rotation.y);
    const p = camera.position;
    const nx = p.x + (x * c + z * s) * step, nz = p.z + (z * c - x * s) * step;
    if (home && Math.hypot(nx - path.end.x, nz - path.end.z) > .55) return;
    const previousX = p.x, previousZ = p.z;
    if (clear({ x: nx, z: p.z })) p.x = nx;
    if (clear({ x: p.x, z: nz })) p.z = nz;
    if (p.x !== previousX || p.z !== previousZ) invalidate();
  });
  return null;
}
