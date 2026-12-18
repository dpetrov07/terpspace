import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import { Group, Plane, Raycaster, Vector2, Vector3 } from "three";
import type { FurniturePlacement, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { inches } from "@/data/units";
import { mount, wallFrame } from "@/lib/wall-placement";
import { clearanceWarning, isWallItem, itemHeight, previewPlacement } from "@/lib/furniture-placement";
import { dragPlacement, footprintCorners, placementGaps, rotatePlacement } from "@/lib/furniture-snapping";
import type { useRoomEditor } from "../editor/useRoomEditor";
import type { Decor } from "./DormDecor";
import { RoomModel } from "../RoomModel";

export type Editing = Pick<ReturnType<typeof useRoomEditor>, "adjustWall" | "pending" | "cancelPlacement" | "active" | "invalidId" | "select" | "place" | "rotate" | "duplicate" | "removeFurniture" | "undo" | "redo" | "canUndo" | "canRedo">;
type Props = {
  room: Room;
  editing: Editing;
  decor?: Decor;
  showFurniture: boolean;
  wallMode: "adaptive" | "transparent";
  cursor: RefObject<HTMLDivElement | null>;
  ring: RefObject<HTMLDivElement | null>;
  toolbar: RefObject<HTMLDivElement | null>;
  status: RefObject<HTMLOutputElement | null>;
};
type Preview = ReturnType<typeof dragPlacement>;

export function FurnitureInteraction(props: Props) {
  const { room, showFurniture, wallMode, editing, toolbar, cursor, ring, status } = props;
  const { camera, gl } = useThree();
  const controls = useThree(state => state.controls) as { enabled: boolean } | null;
  const models = useRef<Group>(null);
  const [preview, setPreview] = useState<Preview>();
  const rotating = useRef(false);
  const current = useRef(props);
  useLayoutEffect(() => { current.current = props; });

  useFrame(({ size }) => {
    const bar = toolbar.current, circle = ring.current, item = editing.active;
    if (!bar || !circle || !item || !showFurniture) return;
    circle.style.visibility = preview && !rotating.current ? "hidden" : "";
    if (preview) {
      circle.style.rotate = `${item.rotation - preview.item.rotation}deg`;
      return;
    }
    circle.style.rotate = "";
    const y = item.elevation ?? 0;
    const center = new Vector3(item.x, y + itemHeight(item) / 2, item.z).project(camera);
    const cx = (center.x + 1) * size.width / 2, cy = (1 - center.y) * size.height / 2;
    let radius = 42;
    let top = size.height, bottom = 0;
    for (const corner of footprintCorners(item)) for (const h of [0, itemHeight(item)]) {
      const p = new Vector3(corner.x, y + h, corner.z).project(camera);
      const py = (1 - p.y) * size.height / 2;
      radius = Math.max(radius, Math.hypot((p.x - center.x) * size.width / 2, py - cy) + 14);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
    radius = Math.min(radius, Math.max(42, Math.max(cx, size.width - cx) - 20));
    circle.classList.toggle("handle-left", cx + radius > size.width - 18);
    circle.style.left = `${cx - radius}px`;
    circle.style.top = `${cy - radius}px`;
    circle.style.width = circle.style.height = `${radius * 2}px`;
    const x = Math.max(6, Math.min(size.width - bar.offsetWidth - 6, (center.x + 1) * size.width / 2 - bar.offsetWidth / 2));
    const above = top - bar.offsetHeight - 12;
    const py = above > 56 ? above : bottom + 12;
    const pos = Math.max(56, Math.min(size.height - bar.offsetHeight - 62, py));
    const transform = `translate(${Math.round(x)}px, ${Math.round(pos)}px)`;
    if (bar.style.transform !== transform) bar.style.transform = transform;
  });

  useEffect(() => {
    const canvas = gl.domElement, bar = toolbar.current!, label = status.current!;
    const circle = ring.current, thumb = cursor.current!;
    if (!controls || !bar || !label || !circle || !thumb) return;
    const pending = editing.pending;
    let seed = pending?.item;
    let hover: PointerEvent | undefined;
    if (pending) {
      canvas.style.cursor = "crosshair";
      label.dataset.invalid = "false";
      label.textContent = pending.pointer === undefined ? "Click to place · R to turn" : "Drop in the room";
    }
    const ray = new Raycaster();
    const plane = new Plane(new Vector3(0, 1, 0));
    let drag: {
      pointer: number; item: FurniturePlacement; start: PointerEvent; grab: Vector3;
      angle?: number; pivot: Vector2; last?: FurniturePlacement; moved: boolean;
    } | undefined;
    let empty: PointerEvent | undefined;

    function pointer(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2((e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height), camera);
      return rect;
    }
    function project(height: number) {
      plane.constant = -height;
      return ray.ray.intersectPlane(plane, new Vector3());
    }
    function wallPreview(item: FurniturePlacement, grab?: Vector3) {
      const { room } = current.current;
      const { origin, direction } = ray.ray;
      const topDown = Math.abs(camera.getWorldDirection(new Vector3()).y) > .94;
      const height = itemHeight(item);
      let best: FurniturePlacement | undefined, score = Infinity;
      for (const wall of [...room.walls, ...room.interiorWalls ?? []]) {
        const { dx, dz } = wallFrame(wall);
        const dot = direction.z * dx - direction.x * dz;
        if (!topDown && dot >= -.001) continue;
        const t = topDown ? ((grab?.y ?? item.elevation ?? inches(60) - height / 2) - origin.y) / direction.y
          : ((wall.start.z - origin.z) * dx - (wall.start.x - origin.x) * dz) / dot;
        if (t <= 0) continue;
        const p = ray.ray.at(t, new Vector3());
        if (grab && wall.id === item.wallId) {
          p.x += item.x - grab.x;
          p.z += item.z - grab.z;
        }
        const y = topDown ? item.elevation ?? inches(60) - height / 2
          : p.y - (grab ? grab.y - (item.elevation ?? 0) : height / 2);
        const fit = mount(room, wall, item, p, y);
        if (!fit) continue;
        const error = Math.hypot(fit.x - p.x, fit.z - p.z, fit.elevation - y) + t * .001;
        if (error < score) { score = error; best = fit; }
      }
      if (best) return { ...previewPlacement(room, best), item: best, guides: [] };
    }
    function feedback(result: NonNullable<Preview>) {
      return clearanceWarning(current.current.room, result.items, result.item) ??
        (!result.valid ? "Invalid placement" : isWallItem(result.item) ? `Bottom · ${Math.round(result.item.elevation! / inches(1))}″ above floor` : "");
    }
    function catalogPreview(e: PointerEvent) {
      if (!seed) return;
      hover = e;
      const rect = pointer(e);
      const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      thumb.hidden = inside;
      if (!inside) thumb.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
      const item = seed;
      const result = !inside ? undefined : isWallItem(item) ? wallPreview(item) : dragPlacement(current.current.room, item, elevation => {
        const p = project(elevation);
        if (p) return { ...item, x: p.x, z: p.z, elevation };
      }, !e.altKey);
      if (result && !result.item.elevation) seed = { ...item, rotation: result.item.rotation };
      setPreview(result);
      label.dataset.invalid = String(!!result && !result.valid);
      label.textContent = (result && feedback(result)) || (result?.item.elevation
        ? `On surface · ${Math.round(result.item.elevation / inches(1))}″ high`
        : isWallItem(item) ? "Choose a wall" : pending?.pointer === undefined ? "Click to place · R to turn" : "Drop in the room");
      return result;
    }
    function drop(e: PointerEvent) {
      cancelAnimationFrame(frame);
      const result = catalogPreview(e);
      if (result) current.current.editing.place(result.item);
      else current.current.editing.cancelPlacement();
    }
    function down(e: PointerEvent) {
      if (drag) { e.stopImmediatePropagation(); return; }
      if (e.button !== 0 || !e.isPrimary || !models.current) return;
      const { room, editing, showFurniture } = current.current;
      if (!showFurniture) return;
      if (pending) {
        e.stopImmediatePropagation();
        e.preventDefault();
        if (pending.pointer === undefined) drop(e);
        return;
      }
      const handle = (e.target as Element).closest<HTMLElement>("[data-handle]")?.dataset.handle;
      if (e.currentTarget === bar && !handle) return;
      const rect = pointer(e);
      let item = editing.active;
      let grab;
      if (!handle) {
        const targets = models.current.children.filter(group => !editing.invalidId || group.userData.itemId === editing.invalidId);
        const hits = ray.intersectObjects(targets);
        const hit = hits.find(h => !h.object.userData.hitArea) ?? hits[0];
        if (!hit) { empty = e; return; }
        let group = hit.object;
        while (group.parent && group.parent !== models.current) group = group.parent;
        item = room.defaultLayout.furniture.find(i => i.id === group.userData.itemId);
        grab = hit.point;
      }
      if (!item) return;
      grab ??= handle === "rotate" ? new Vector3() : project(item.elevation ?? 0);
      if (!grab) return;
      const center = new Vector3(item.x, (item.elevation ?? 0) + itemHeight(item) / 2, item.z).project(camera);
      const pivot = new Vector2(rect.left + (center.x + 1) * rect.width / 2, rect.top + (1 - center.y) * rect.height / 2);
      const angle = handle === "rotate" ? Math.atan2(e.clientY - pivot.y, e.clientX - pivot.x) : undefined;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      empty = undefined;
      controls!.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
      rotating.current = angle !== undefined;
      drag = { pointer: e.pointerId, item, start: e, grab, pivot, angle, moved: false };
      editing.select(item.id);
    }

    let frame = 0;
    function scheduleMove(e: PointerEvent) {
      if (pending ? pending.pointer !== undefined && pending.pointer !== e.pointerId : drag?.pointer !== e.pointerId) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => pending ? catalogPreview(e) : move(e));
    }

    function move(e: PointerEvent) {
      if (!drag || drag.pointer !== e.pointerId) return;
      const { item, start, grab, pivot, angle } = drag;
      if (!drag.moved && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 3) return;
      drag.moved = true;
      const { room } = current.current;
      const align = !e.altKey;
      let result: Preview;
      if (isWallItem(item)) {
        pointer(e);
        result = wallPreview(item, grab);
      } else if (angle !== undefined) {
        const delta = angle - Math.atan2(e.clientY - pivot.y, e.clientX - pivot.x);
        let rotation = Math.round(item.rotation + delta * 180 / Math.PI);
        const quarter = Math.round(rotation / 90) * 90;
        if (e.shiftKey || (align && Math.abs(rotation - quarter) <= 4)) rotation = quarter;
        result = rotatePlacement(room, item, rotation, align);
      } else {
        pointer(e);
        const rotation = drag.last && !drag.last.elevation ? drag.last.rotation : item.rotation;
        result = dragPlacement(room, item, elevation => {
          const p = project(grab.y + elevation - (item.elevation ?? 0));
          if (p) return { ...item, rotation, x: item.x + p.x - grab.x, z: item.z + p.z - grab.z, elevation };
        }, align);
      }
      if (!result) return;
      drag.last = result.item;
      setPreview(result);
      bar.style.visibility = "hidden";
      label.dataset.invalid = String(!result.valid);
      label.textContent = feedback(result) || (angle !== undefined ? `${result.item.rotation}°`
        : result.item.elevation ? `On surface · ${Math.round(result.item.elevation / inches(1))}″ high`
        : result.guides.length ? "Aligned" : align ? "Moving" : "Free move");
    }

    function finish(commit: boolean) {
      if (!drag) return;
      cancelAnimationFrame(frame);
      const { pointer, item, last, moved, angle } = drag;
      rotating.current = false;
      drag = undefined;
      if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      controls!.enabled = true;
      canvas.style.cursor = "";
      bar.style.visibility = "";
      label.textContent = "";
      setPreview(undefined);
      if (!commit) return;
      const { editing } = current.current;
      if (!moved && angle !== undefined) editing.rotate(-15);
      if (last && (last.rotation !== item.rotation || Math.hypot(last.x - item.x, last.z - item.z) > 1e-6 ||
        (last.elevation ?? 0) !== (item.elevation ?? 0))) editing.place(last);
    }
    function up(e: PointerEvent) {
      if (pending?.pointer === e.pointerId) return drop(e);
      if (drag?.pointer === e.pointerId) {
        move(e);
        finish(true);
      }
      if (empty?.pointerId === e.pointerId && Math.hypot(e.clientX - empty.clientX, e.clientY - empty.clientY) < 3) current.current.editing.select(null);
      empty = undefined;
    }
    function cancel() {
      if (pending) current.current.editing.cancelPlacement();
      finish(false);
      empty = undefined;
    }
    function key(e: KeyboardEvent) {
      if (pending && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cancel();
        return;
      }
      if (e.defaultPrevented || (e.target as Element)?.closest?.("input, textarea, select, [contenteditable], dialog[open]")) return;
      const { editing, showFurniture } = current.current;
      const { active } = editing;
      const k = e.key.toLowerCase();
      if (seed) {
        if (k === "r" && !isWallItem(seed) && !e.ctrlKey && !e.metaKey) {
          seed = { ...seed, rotation: (seed.rotation + (e.shiftKey ? 90 : 270)) % 360, manualRotation: true };
          if (hover) catalogPreview(hover);
          e.preventDefault();
        }
        return;
      }
      if (drag) {
        if (k === "escape") cancel();
        return;
      }
      if (e.metaKey || e.ctrlKey) {
        if (k === "z") e.shiftKey ? editing.redo() : editing.undo();
        else if (k === "y") editing.redo();
        else if (k === "d" && active && showFurniture) editing.duplicate();
        else return;
      } else if (!active || !showFurniture) return;
      else if (k === "escape") editing.select(null);
      else if (k === "delete" || k === "backspace") editing.removeFurniture();
      else if (k === "r") editing.rotate(e.shiftKey ? 90 : -90, !e.altKey);
      else if (k.startsWith("arrow")) {
        const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const dx = k === "arrowright" ? 1 : k === "arrowleft" ? -1 : 0;
        const dz = k === "arrowdown" ? 1 : k === "arrowup" ? -1 : 0;
        const step = inches(e.shiftKey ? 0.25 : 1);
        if (isWallItem(active)) {
          editing.adjustWall(dx * step, -dz * step);
          e.preventDefault();
          return;
        }
        const x = active.x + (right.x * dx - right.z * dz) * step;
        const z = active.z + (right.z * dx + right.x * dz) * step;
        const result = dragPlacement(current.current.room, active, elevation => ({ ...active, x, z, elevation }), false);
        if (result) editing.place(result.item);
      } else return;
      e.preventDefault();
    }
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    canvas.addEventListener("pointerdown", down, options);
    bar.addEventListener("pointerdown", down, options);
    circle.addEventListener("pointerdown", down, options);
    window.addEventListener("pointermove", scheduleMove, options);
    window.addEventListener("pointerup", up, options);
    canvas.addEventListener("lostpointercapture", cancel, options);
    window.addEventListener("pointercancel", cancel, options);
    window.addEventListener("blur", cancel, options);
    window.addEventListener("keydown", key, options);
    return () => {
      events.abort();
      cancelAnimationFrame(frame);
      finish(false);
      if (pending) {
        setPreview(undefined);
        thumb.hidden = true;
        canvas.style.cursor = "";
        label.textContent = "";
      }
    };
  }, [camera, gl, controls, toolbar, cursor, ring, status, editing.pending, room.id, room.defaultLayout.furniture, showFurniture]);

  const bounds = roomBounds(room);
  const selected = showFurniture ? preview?.item ?? editing.active : undefined;
  const y = (selected?.elevation ?? 0) + 0.015;
  return <>
    <RoomModel decor={props.decor} room={room} items={preview?.items} models={models} wallMode={wallMode} showFurniture={showFurniture} selectedId={selected?.id} invalid={preview ? !preview.valid : !!editing.invalidId} />
    {selected && !isWallItem(selected) && placementGaps(room, preview?.items ?? room.defaultLayout.furniture, selected).map(({ start, end, distance }, index) => {
      const total = Math.round(distance / inches(.25)) / 4;
      return <group key={index}>
        <Line points={[[start.x, y, start.z], [end.x, y, end.z]]} color="#573294" lineWidth={1.2} transparent opacity={.75} depthTest={false} renderOrder={11} />
        <Html center position={[(start.x + end.x) / 2, y, (start.z + end.z) / 2]} zIndexRange={[1, 1]} wrapperClass="gap-wrapper" className="placement-gap">
          {total >= 12 && `${Math.floor(total / 12)}′ `}{total % 12}″
        </Html>
      </group>;
    })}
    {preview?.guides.map(({ axis, at }) => <Line key={axis} color="#7447c8" lineWidth={1} transparent opacity={0.55} depthTest={false} renderOrder={11}
      points={axis === "x" ? [[at, y, bounds.centerZ - bounds.depth / 2], [at, y, bounds.centerZ + bounds.depth / 2]]
        : [[bounds.centerX - bounds.width / 2, y, at], [bounds.centerX + bounds.width / 2, y, at]]} />)}
  </>;
}
