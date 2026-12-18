"use client";

import type { View } from "../RoomViewer";
import { useEffect, useState } from "react";
import { furniture, type FurnitureId } from "@/data/furniture";
import { isProductId } from "@/data/products";
import { loadRoom, roomTypeLabel } from "@/data/rooms";
import type { FurnitureLayout } from "@/data/buildings/pyon-chen/layouts";
import { inches } from "@/data/units";
import { rotatePlacement } from "@/lib/furniture-snapping";
import { roomBounds } from "@/data/room-geometry";
import { canPlaceFurniture, fitSurface, portable, previewPlacement, supports, surface } from "@/lib/furniture-placement";
import type { FurniturePlacement, Room } from "@/data/room";

type Snapshot = { layoutId: string; furniture: FurniturePlacement[]; selected: string | null };
type Edit = Snapshot & {
  roomId: string;
  message: string;
  saved: FurniturePlacement[];
  past: Snapshot[];
  future: Snapshot[];
};

function readSaved(room: Room, key: string) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const saved = data as { version?: unknown; layoutId?: unknown; furniture?: unknown };
    if (saved.version !== 1 || typeof saved.layoutId !== "string" || !Array.isArray(saved.furniture)) return null;
    const items = saved.furniture as FurniturePlacement[];
    if (new Set(items.map((item) => item?.id)).size !== items.length || !items.every((item) =>
      item && typeof item.id === "string" && typeof item.furnitureId === "string" && item.furnitureId in furniture &&
      furniture[item.furnitureId].category !== "mattress" && (isProductId(item.furnitureId) || furniture[item.furnitureId].buildingId === room.buildingId) && Number.isFinite(item.x) && Number.isFinite(item.z) &&
      Number.isInteger(item.rotation) && item.rotation >= 0 && item.rotation < 360)) return null;
    if (!items.every((item) => canPlaceFurniture(room, items, item))) return null;
    return { layoutId: saved.layoutId, furniture: items };
  } catch { return null; }
}

export function useRoomEditor(roomId: string, example: boolean) {
  const key = `umd-room-layout:v1:${example ? "example:" : ""}${roomId}`;
  const [showFurniture, setShowFurniture] = useState(true);
  const [view, setView] = useState<View>("perspective");
  const [wallMode, setWallMode] = useState<"adaptive" | "transparent">("adaptive");
  const [resetViewKey, setResetViewKey] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [loaded, setLoaded] = useState<{ room: Room; layouts: FurnitureLayout[] } | null>(null);

  useEffect(() => {
    let active = true;
    loadRoom(roomId).then(result => {
      if (!active) return;
      const saved = readSaved(result.room, key);
      const layout = result.layouts.find(l => l.id === saved?.layoutId) ?? result.layouts[0];
      const items = saved?.furniture ?? layout.furniture;
      setLoaded(result);
      setEdit({ roomId, layoutId: layout.id, furniture: items, selected: null, message: saved ? "Saved layout loaded." : "",
        saved: items, past: [], future: [] });
    });
    return () => { active = false; };
  }, [roomId, key]);

  const layouts = loaded?.layouts ?? [];
  const layout = layouts.find(candidate => candidate.id === edit?.layoutId) ?? layouts[0];
  const placements = edit?.furniture ?? [];
  const selected = edit?.selected ?? null;
  const room = loaded && edit?.roomId === roomId ? { ...loaded.room, defaultLayout: { source: layout.source, furniture: placements } } : null;
  const active = placements.find(item => item.id === selected);
  const availableFurniture = (Object.keys(furniture) as FurnitureId[]).filter((id) => !isProductId(id) && furniture[id].buildingId === room?.buildingId && furniture[id].category !== "mattress");

  function update(changes: Partial<Edit>) {
    setEdit(current => current && { ...current, message: "", ...changes });
  }
  function snapshot(): Snapshot {
    return { layoutId: layout.id, furniture: placements, selected };
  }
  function commit(items: FurniturePlacement[], id: string | null, message = "", layoutId = layout.id) {
    update({ layoutId, furniture: items, selected: id, message, past: [...edit!.past.slice(-99), snapshot()], future: [] });
  }
  function undo() {
    if (edit?.past.length) update({ ...edit.past.at(-1)!, past: edit.past.slice(0, -1), future: [...edit.future, snapshot()] });
  }
  function redo() {
    if (edit?.future.length) update({ ...edit.future.at(-1)!, future: edit.future.slice(0, -1), past: [...edit.past, snapshot()] });
  }
  function changeLayout(id: string) {
    commit(layouts.find(candidate => candidate.id === id)!.furniture, null, "Starting layout selected.", id);
  }
  function select(id: string | null) {
    update({ selected: id });
  }
  function place(item: FurniturePlacement) {
    const preview = previewPlacement(room!, item);
    if (preview.valid) commit(preview.items, item.id);
    else update({ message: "No clearance here. Move the item to make space." });
  }
  function rotate(degrees: number, align = true) {
    if (active) place(rotatePlacement(room!, active, active.rotation + degrees, align).item);
  }
  function addFurniture(furnitureId: FurnitureId, source?: FurniturePlacement) {
    const bounds = roomBounds({ ...room!, attachedSpaces: [] });
    const x0 = source?.x ?? bounds.centerX, z0 = source?.z ?? bounds.centerZ;
    const candidates: FurniturePlacement[] = [];
    const id = `added-${crypto.randomUUID()}`;
    for (const rotation of source ? [source.rotation] : [0, 90]) {
      const seed = { id, furnitureId, rotation, x: x0, z: z0 };
      if (portable(seed)) for (const base of placements) {
        const top = surface(base);
        const fit = top && fitSurface(top, { ...seed, x: top.x, z: top.z });
        if (fit) candidates.push(fit);
      }
      for (let x = bounds.centerX - bounds.width / 2; x <= bounds.centerX + bounds.width / 2; x += inches(4)) {
        for (let z = bounds.centerZ - bounds.depth / 2; z <= bounds.centerZ + bounds.depth / 2; z += inches(4)) {
          candidates.push({ ...seed, x, z });
        }
      }
    }
    const distance = (p: FurniturePlacement) => (p.x - x0) ** 2 + (p.z - z0) ** 2;
    candidates.sort((a, b) => distance(a) - distance(b));
    const item = candidates.find(candidate => canPlaceFurniture(room!, placements, candidate));
    if (!item) return update({ message: `No clear spot for ${furniture[furnitureId].name.toLowerCase()}.` });
    if (view === "walk") setView("perspective");
    setShowFurniture(true);
    commit([...placements, item], item.id, `${furniture[furnitureId].name} added. Drag to position it.`);
  }
  function duplicate() {
    if (active) addFurniture(active.furnitureId, active);
  }
  function removeFurniture() {
    if (!active) return;
    if (placements.some(item => supports(active, item))) return update({ message: "Move the items on top first." });
    commit(placements.filter(item => item !== active), null, `${furniture[active.furnitureId].name} removed.`);
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ version: 1, layoutId: layout.id, furniture: placements }));
      update({ message: "Layout saved on this device.", saved: placements });
    } catch { update({ message: "Could not save on this device." }); }
  }
  function reset() {
    try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
    commit(layout.furniture, null, "Starting layout restored.");
    update({ saved: layout.furniture, message: "Starting layout restored." });
  }

  return { room, exampleTitle: example && loaded ? roomTypeLabel(loaded.room) : undefined, layout, layouts, placements, selected, message: edit?.message ?? "", dirty: edit?.saved !== placements, active,
    availableFurniture, showFurniture, setShowFurniture, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    changeLayout, select, place, rotate, duplicate, addFurniture, removeFurniture, save, reset,
    undo, redo, canUndo: !!edit?.past.length, canRedo: !!edit?.future.length };
}
