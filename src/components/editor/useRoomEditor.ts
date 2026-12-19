"use client";

import { useEffect, useMemo, useState } from "react";
import type { View } from "../RoomViewer";
import { accessories, furniture, type FurnitureId } from "@/data/furniture";
import { isProductId } from "@/data/products";
import { loadRoom, roomTypeLabel } from "@/data/rooms";
import type { FurnitureLayout } from "@/data/buildings/pyon-chen/layouts";
import { inches } from "@/data/units";
import { rotatePlacement } from "@/lib/furniture-snapping";
import { roomBounds } from "@/data/room-geometry";
import { mount, mounted, wallFrame } from "@/lib/wall-placement";
import { clearanceWarning, isWallItem, isBedding, settleBedding, canPlaceFurniture, fitSurface, moveStack, portable, supports, surface } from "@/lib/furniture-placement";
import type { FurniturePlacement, Room } from "@/data/room";

type Snapshot = { layoutId: string; furniture: FurniturePlacement[]; selected: string | null; invalidId?: string };
type Edit = Snapshot & {
  pending?: { item: FurniturePlacement; pointer?: number };
  roomId: string;
  message: string;
  saved: FurniturePlacement[];
  past: Snapshot[];
  future: Snapshot[];
};

const retiredBeds = new Set<string>(["pyon-chen-single-bed-diagram", "pyon-chen-bunk-bed"]);

function readSaved(room: Room, key: string) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const saved = data as { version?: unknown; layoutId?: unknown; furniture?: unknown };
    if (saved.version !== 1 || typeof saved.layoutId !== "string" || !Array.isArray(saved.furniture)) return null;
    const items = (saved.furniture as FurniturePlacement[]).map(item =>
      item && retiredBeds.has(item.furnitureId)
        ? { ...item, furnitureId: "pyon-chen-adjustable-bed" as const, bedHeight: "low" as const } : item);
    if (new Set(items.map((item) => item?.id)).size !== items.length || !items.every((item) =>
      item && typeof item.id === "string" && typeof item.furnitureId === "string" && item.furnitureId in furniture &&
      furniture[item.furnitureId].category !== "mattress" && (isProductId(item.furnitureId) || item.furnitureId in accessories || furniture[item.furnitureId].buildingId === room.buildingId) && Number.isFinite(item.x) && Number.isFinite(item.z) &&
      Number.isFinite(item.rotation) && item.rotation >= 0 && item.rotation < 360)) return null;
    for (const item of items) {
      if (!item.elevation || isWallItem(item)) continue;
      const parent = items.find(p => p.id === item.supportId);
      if (parent && furniture[parent.furnitureId].category === "topper") item.supportId = parent.supportId;
      if (!item.supportId) item.supportId = items.find(base => supports(base, item))?.id;
    }
    const furnitureWithMountedArt = items.map(item => {
      if (!isWallItem(item) || mounted(room, item)) return item;
      const wall = [...room.walls, ...room.interiorWalls ?? []].find(wall => wall.id === item.wallId);
      return (wall && mount(room, wall, item, item, item.elevation ?? 0)) ?? item;
    });
    return { layoutId: saved.layoutId, furniture: settleBedding(furnitureWithMountedArt) };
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
      const invalidId = saved ? items.find(item => !canPlaceFurniture(result.room, items, item))?.id : undefined;
      setLoaded(result);
      setEdit({ roomId, layoutId: layout.id, furniture: items, selected: invalidId ?? null, invalidId, message: saved ? "Saved layout loaded." : "",
        saved: items, past: [], future: [] });
    });
    return () => { active = false; };
  }, [roomId, key]);

  const layouts = loaded?.layouts ?? [];
  const layout = layouts.find(candidate => candidate.id === edit?.layoutId) ?? layouts[0];
  const placements = edit?.furniture ?? [];
  const selected = edit?.selected ?? null;
  const room = useMemo(() => loaded && edit?.roomId === roomId
    ? { ...loaded.room, defaultLayout: { source: layout.source, furniture: placements } }
    : null, [loaded, edit?.roomId, roomId, layout, placements]);
  const invalidId = edit?.invalidId;
  const pending = edit?.pending;
  const active = !pending ? placements.find(item => item.id === selected) : undefined;
  const availableFurniture = (Object.keys(furniture) as FurnitureId[]).filter((id) => !isProductId(id) && furniture[id].buildingId === room?.buildingId && furniture[id].category !== "mattress");

  function update(changes: Partial<Edit>) {
    setEdit(current => current && { ...current, pending: undefined, message: "", ...changes });
  }
  function snapshot(): Snapshot {
    return { layoutId: layout.id, furniture: placements, selected, invalidId };
  }
  function commit(items: FurniturePlacement[], id: string | null, message = "", layoutId = layout.id, invalidId?: string) {
    update({ layoutId, furniture: items, selected: invalidId ?? id, invalidId, message, past: [...edit!.past.slice(-99), snapshot()], future: [] });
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
    if (!invalidId) update({ selected: id });
  }
  function invalidPlacement(items: FurniturePlacement[], movedId?: string) {
    const invalid = (item: FurniturePlacement) => !canPlaceFurniture(room!, items, item);
    const changed = items.find(item => !placements.includes(item) && invalid(item));
    if (changed) return movedId ?? changed.id;
    return invalidId && items.find(invalid)?.id;
  }
  function place(item: FurniturePlacement) {
    if (invalidId && item.id !== invalidId) return;
    const items = moveStack(placements, item);
    const blocked = invalidPlacement(items, item.id);
    commit(items, item.id, "", layout.id, blocked);
  }
  function rotate(degrees: number, align = true) {
    if (active && !isWallItem(active)) place(rotatePlacement(room!, active, active.rotation + degrees, align).item);
  }
  function adjustWall(horizontal: number, vertical: number) {
    if (!active || !room) return;
    const wall = [...room.walls, ...room.interiorWalls ?? []].find(w => w.id === active.wallId);
    if (!wall) return;
    const { dx, dz } = wallFrame(wall);
    const result = mount(room, wall, active, { x: active.x + dx * horizontal, z: active.z + dz * horizontal }, (active.elevation ?? 0) + vertical);
    if (result && (result.elevation !== active.elevation || Math.hypot(active.x - result.x, active.z - result.z) > 1e-6)) place(result);
  }
  function addFurniture(furnitureId: FurnitureId, pointer?: number) {
    if (invalidId) return;
    if (view === "walk") setView("perspective");
    setShowFurniture(true);
    update({ pending: { item: { id: `added-${crypto.randomUUID()}`, furnitureId, rotation: 0, x: 0, z: 0 }, pointer } });
  }
  function cancelPlacement() {
    update({ pending: undefined });
  }
  function duplicate() {
    if (!active || invalidId) return;
    if (isWallItem(active) || isBedding(active)) {
      update({ pending: { item: { ...active, id: `added-${crypto.randomUUID()}`, supportId: undefined, wallId: undefined } } });
      return;
    }
    const { furnitureId, x: x0, z: z0 } = active;
    const bounds = roomBounds({ ...room!, attachedSpaces: [] });
    const candidates: FurniturePlacement[] = [];
    const id = `added-${crypto.randomUUID()}`;
    const seed = { ...active, id, elevation: 0, supportId: undefined };
    if (portable(seed)) for (const base of placements) {
      const top = surface(base, seed);
      const fit = top && fitSurface(top, { ...seed, x: top.x, z: top.z });
      if (fit) candidates.push(fit);
    }
    for (let x = bounds.centerX - bounds.width / 2; x <= bounds.centerX + bounds.width / 2; x += inches(4)) {
      for (let z = bounds.centerZ - bounds.depth / 2; z <= bounds.centerZ + bounds.depth / 2; z += inches(4)) {
        candidates.push({ ...seed, x, z });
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
  function removeFurniture() {
    if (!active) return;
    let items = placements.filter(item => item !== active);
    for (const item of items.filter(item => supports(active, item))) {
      const lowered = { ...item, elevation: active.elevation ?? 0, supportId: active.supportId };
      items = moveStack(items, lowered);
    }
    items = settleBedding(items);
    commit(items, null, `${furniture[active.furnitureId].name} removed.`, layout.id, invalidPlacement(items));
  }
  function save() {
    if (invalidId) return;
    try {
      localStorage.setItem(key, JSON.stringify({ version: 1, layoutId: layout.id, furniture: placements }));
      update({ message: "Layout saved on this device.", saved: placements });
    } catch { update({ message: "Could not save on this device." }); }
  }
  function reset() {
    try { localStorage.removeItem(key); } catch { return update({ message: "Could not reset the saved layout on this device." }); }
    commit(layout.furniture, null, "Starting layout restored.");
    update({ saved: layout.furniture, message: "Starting layout restored." });
  }

  const warning = active && room && clearanceWarning(room, placements, active);
  return { room, exampleTitle: example && loaded ? roomTypeLabel(loaded.room) : undefined, layout, layouts, placements, selected, invalidId, message: invalidId ? `${warning ?? "Invalid placement"}. Move, remove or undo.` : warning || edit?.message || "", dirty: edit?.saved !== placements, active,
    availableFurniture, showFurniture, setShowFurniture, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    pending, cancelPlacement, adjustWall, changeLayout, select, place, rotate, duplicate, addFurniture, removeFurniture, save, reset,
    undo, redo, canUndo: !!edit?.past.length, canRedo: !!edit?.future.length };
}
