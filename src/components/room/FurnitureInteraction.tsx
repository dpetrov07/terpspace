import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { Group, Plane, Raycaster, Vector2, Vector3 } from "three";
import type { FurniturePlacement, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { inches } from "@/data/units";
import { furnitureFootprint, itemHeight } from "@/lib/furniture-placement";
import { dragPlacement, rotatePlacement } from "@/lib/furniture-snapping";
import type { useRoomEditor } from "../editor/useRoomEditor";
import type { Decor } from "./DormDecor";
import { RoomModel } from "../RoomModel";

export type Editing = Pick<ReturnType<typeof useRoomEditor>, "active" | "snap" | "setSnap" | "select" | "place" | "rotate" | "duplicate" | "removeFurniture" | "undo" | "redo" | "canUndo" | "canRedo">;
type Props = {
  room: Room;
  editing: Editing;
  decor?: Decor;
  showFurniture: boolean;
  wallMode: "adaptive" | "transparent";
  toolbar: RefObject<HTMLDivElement | null>;
  status: RefObject<HTMLOutputElement | null>;
};
type Preview = ReturnType<typeof dragPlacement>;

export function FurnitureInteraction(props: Props) {
  const { room, showFurniture, wallMode, editing, toolbar, status } = props;
  const { camera, gl } = useThree();
  const controls = useThree(state => state.controls) as { enabled: boolean } | null;
  const models = useRef<Group>(null);
  const [preview, setPreview] = useState<Preview>();
  const current = useRef(props);
  useLayoutEffect(() => { current.current = props; });

  useFrame(({ size }) => {
    const bar = toolbar.current, item = editing.active;
    if (!bar || !item || !showFurniture || preview) return;
    const r = furnitureFootprint(item);
    const y = item.elevation ?? 0;
    const center = new Vector3(item.x, y, item.z).project(camera);
    let top = size.height, bottom = 0;
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const h of [0, itemHeight(item)]) {
      const p = new Vector3(item.x + dx * r.width / 2, y + h, item.z + dz * r.depth / 2).project(camera);
      const py = (1 - p.y) * size.height / 2;
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
    const x = Math.max(6, Math.min(size.width - bar.offsetWidth - 6, (center.x + 1) * size.width / 2 - bar.offsetWidth / 2));
    const above = top - bar.offsetHeight - 12;
    const py = above > 56 ? above : bottom + 12;
    const pos = Math.max(56, Math.min(size.height - bar.offsetHeight - 62, py));
    const transform = `translate(${Math.round(x)}px, ${Math.round(pos)}px)`;
    if (bar.style.transform !== transform) bar.style.transform = transform;
  });

  useEffect(() => {
    const canvas = gl.domElement, bar = toolbar.current!, label = status.current!;
    if (!controls || !bar || !label) return;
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
    function down(e: PointerEvent) {
      if (drag) { e.stopImmediatePropagation(); return; }
      if (e.button !== 0 || !e.isPrimary || !models.current) return;
      const { room, editing, showFurniture } = current.current;
      if (!showFurniture) return;
      const handle = (e.target as Element).closest<HTMLElement>("[data-handle]")?.dataset.handle;
      if (e.currentTarget === bar && !handle) return;
      const rect = pointer(e);
      let item = editing.active;
      let grab;
      if (!handle) {
        const hits = ray.intersectObjects(models.current.children);
        const hit = hits.find(h => !h.object.userData.hitArea) ?? hits[0];
        if (!hit) { empty = e; return; }
        let group = hit.object;
        while (group.parent && group.parent !== models.current) group = group.parent;
        item = room.defaultLayout.furniture.find(i => i.id === group.userData.itemId);
        grab = hit.point;
      }
      if (!item) return;
      grab ??= project(item.elevation ?? 0);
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
      drag = { pointer: e.pointerId, item, start: e, grab, pivot, angle, moved: false };
      editing.select(item.id);
    }

    function move(e: PointerEvent) {
      if (!drag || drag.pointer !== e.pointerId) return;
      const { item, start, grab, pivot, angle } = drag;
      if (!drag.moved && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 3) return;
      drag.moved = true;
      const { room, editing: { snap } } = current.current;
      const align = snap && !e.altKey;
      let result: Preview;
      if (angle !== undefined) {
        const delta = angle - Math.atan2(e.clientY - pivot.y, e.clientX - pivot.x);
        let rotation = Math.round(item.rotation + delta * 180 / Math.PI);
        const quarter = Math.round(rotation / 90) * 90;
        if (e.shiftKey || (align && Math.abs(rotation - quarter) <= 4)) rotation = quarter;
        result = rotatePlacement(room, item, rotation, align);
      } else {
        pointer(e);
        result = dragPlacement(room, item, elevation => {
          const p = project(grab.y + elevation - (item.elevation ?? 0));
          if (p) return { ...item, x: item.x + p.x - grab.x, z: item.z + p.z - grab.z, elevation };
        }, align);
      }
      if (!result) return;
      if (result.valid) drag.last = result.item;
      setPreview(result);
      bar.style.visibility = "hidden";
      label.dataset.invalid = String(!result.valid);
      label.textContent = !result.valid ? "Blocked · Release to return" : angle !== undefined ? `${result.item.rotation}°`
        : result.item.elevation ? `On surface · ${Math.round(result.item.elevation / inches(1))}″ high`
        : result.guides.length ? "Aligned" : align ? "Moving" : "Free move";
    }

    function finish(commit: boolean) {
      if (!drag) return;
      const { pointer, item, last, moved, angle } = drag;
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
      if (drag?.pointer === e.pointerId) {
        move(e);
        finish(true);
      }
      if (empty?.pointerId === e.pointerId && Math.hypot(e.clientX - empty.clientX, e.clientY - empty.clientY) < 3) current.current.editing.select(null);
      empty = undefined;
    }
    function cancel() { finish(false); empty = undefined; }
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || (e.target as Element)?.closest?.("input, textarea, select, [contenteditable], dialog[open]")) return;
      const { editing, showFurniture } = current.current;
      const { active } = editing;
      const k = e.key.toLowerCase();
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
      else if (k === "r") editing.rotate(e.shiftKey ? 90 : -90, editing.snap && !e.altKey);
      else if (k.startsWith("arrow")) {
        const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const dx = k === "arrowright" ? 1 : k === "arrowleft" ? -1 : 0;
        const dz = k === "arrowdown" ? 1 : k === "arrowup" ? -1 : 0;
        const step = inches(e.shiftKey ? 0.25 : 1);
        editing.place({ ...active, x: active.x + (right.x * dx - right.z * dz) * step, z: active.z + (right.z * dx + right.x * dz) * step });
      } else return;
      e.preventDefault();
    }
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    canvas.addEventListener("pointerdown", down, options);
    bar.addEventListener("pointerdown", down, options);
    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", up, options);
    canvas.addEventListener("lostpointercapture", cancel, options);
    window.addEventListener("pointercancel", cancel, options);
    window.addEventListener("blur", cancel, options);
    window.addEventListener("keydown", key, options);
    return () => { events.abort(); cancel(); };
  }, [camera, gl, controls, toolbar, status, room.id, room.defaultLayout.furniture, showFurniture]);

  const bounds = roomBounds(room);
  const y = (preview?.item.elevation ?? 0) + 0.015;
  return <>
    <RoomModel decor={props.decor} room={room} items={preview?.items} models={models} wallMode={wallMode} showFurniture={showFurniture} selectedId={editing.active?.id} invalid={preview && !preview.valid} />
    {preview?.guides.map(({ axis, at }) => <Line key={axis} color="#7447c8" lineWidth={1.5} transparent opacity={0.8} depthTest={false} renderOrder={11}
      points={axis === "x" ? [[at, y, bounds.centerZ - bounds.depth / 2], [at, y, bounds.centerZ + bounds.depth / 2]]
        : [[bounds.centerX - bounds.width / 2, y, at], [bounds.centerX + bounds.width / 2, y, at]]} />)}
  </>;
}
