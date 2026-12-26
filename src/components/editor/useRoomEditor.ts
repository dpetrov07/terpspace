"use client";

import { track, roomContext } from "@/lib/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import { preference } from "../room/graphics";
import type { View } from "../RoomViewer";
import { furniture, furniturePresets, type FurnitureId } from "@/data/furniture";
import { isProductId, products } from "@/data/products";
import { loadRoom, roomTypeLabel } from "@/data/rooms";
import type { FurnitureLayout } from "@/data/buildings/pyon-chen/layouts";
import { inches } from "@/data/units";
import { rotatePlacement } from "@/lib/furniture-snapping";
import { roomBounds } from "@/data/room-geometry";
import { clearanceWarning, counterSurfaces, isBedding, settleBedding, canPlaceFurniture, fitSurface, moveStack, portable, supports, surface } from "@/lib/furniture-placement";
import type { FurniturePlacement, Room } from "@/data/room";

type Snapshot = { layoutId: string; furniture: FurniturePlacement[]; selected: string | null; invalidId?: string };
type Edit = Snapshot & {
  pending?: { item: FurniturePlacement; pointer?: number };
  roomId: string;
  message: string;
  saved: FurniturePlacement[];
  hasSave: boolean;
  past: Snapshot[];
  future: Snapshot[];
};

const retiredAccessories = new Set(["sheet", "comforter", "blanket", "poster", "mirror", "print", "mat"]);
const retiredBeds = new Set<string>(["pyon-chen-single-bed-diagram", "pyon-chen-bunk-bed"]);

function itemInfo(id: FurnitureId) {
  if (isProductId(id)) return { product: id, category: products[id].category, retailer: products[id].retailer };
  return { category: furniture[id].category };
}

function readSaved(room: Room, key: string) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const saved = data as { version?: unknown; layoutId?: unknown; furniture?: unknown };
    if (saved.version !== 1 || typeof saved.layoutId !== "string" || !Array.isArray(saved.furniture)) return null;
    const building = furniturePresets[room.buildingId]?.buildingId ?? room.buildingId;
    const items = (saved.furniture as FurniturePlacement[]).filter(item => !retiredAccessories.has(item?.furnitureId)).map(item =>
      (building === "traditional" || building === "suite") && /^(traditional|suite|pyon-chen)-(adjustable-bed|bed|desk|dresser|chair)$/.test(item?.furnitureId)
        ? { ...item, furnitureId: item.furnitureId.replace(/^(traditional|suite|pyon-chen)-/, building + "-").replace("adjustable-bed", "bed") as FurnitureId }
        : item && retiredBeds.has(item.furnitureId)
        ? { ...item, furnitureId: "pyon-chen-adjustable-bed" as const, bedHeight: "low" as const } : item);
    if (new Set(items.map((item) => item?.id)).size !== items.length || !items.every((item) =>
      item && typeof item.id === "string" && typeof item.furnitureId === "string" && item.furnitureId in furniture &&
      furniture[item.furnitureId].category !== "mattress" && (isProductId(item.furnitureId) || furniture[item.furnitureId].buildingId === building) && Number.isFinite(item.x) && Number.isFinite(item.z) &&
      Number.isFinite(item.rotation) && item.rotation >= 0 && item.rotation < 360)) return null;
    for (const item of items) {
      if (!item.elevation) continue;
      const parent = items.find(p => p.id === item.supportId);
      if (parent && furniture[parent.furnitureId].category === "topper") item.supportId = parent.supportId;
      if (!item.supportId) item.supportId = items.find(base => supports(base, item))?.id;
    }
    return { layoutId: saved.layoutId, furniture: settleBedding(items) };
  } catch { return null; }
}

export function useRoomEditor(roomId: string, example: boolean) {
  const key = `umd-room-layout:v1:${example ? "example:" : ""}${roomId}`;
  const [showFurniture, setShowFurniture] = useState(true);
  const [view, setView] = useState<View>("perspective");
  const [wallMode, setWallMode] = useState<"adaptive" | "transparent">("adaptive");
  const [resetViewKey, setResetViewKey] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ room: Room; layouts: FurnitureLayout[] } | null>(null);

  useEffect(() => {
    let active = true;
    setFailed(false);
    loadRoom(roomId).then(result => {
      if (!active) return;
      const saved = readSaved(result.room, key);
      const layout = result.layouts.find(l => l.id === saved?.layoutId) ?? result.layouts[0];
      const items = saved?.furniture ?? layout.furniture;
      const invalidId = saved ? items.find(item => !canPlaceFurniture(result.room, items, item))?.id : undefined;
      track("editor_loaded", { ...roomContext(result.room, roomTypeLabel(result.room), preference()), saved: !!saved, invalid: !!invalidId });
      setLoaded(result);
      setEdit({ roomId, layoutId: layout.id, furniture: items, selected: invalidId ?? null, invalidId, message: saved ? "Saved layout loaded." : "",
        saved: items, hasSave: !!saved, past: [], future: [] });
    }).catch(() => { if (active) { track("load_failure", { stage: "room" }); setFailed(true); } });
    return () => { active = false; };
  }, [roomId, key, attempt]);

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
    if (!edit?.past.length) return;
    track("layout_action", { action: "undo" });
    update({ ...edit.past.at(-1)!, past: edit.past.slice(0, -1), future: [...edit.future, snapshot()] });
  }
  function redo() {
    if (!edit?.future.length) return;
    track("layout_action", { action: "redo" });
    update({ ...edit.future.at(-1)!, future: edit.future.slice(0, -1), past: [...edit.past, snapshot()] });
  }
  function changeLayout(id: string) {
    track("layout_action", { action: "preset" });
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
  const lastNudge = useRef(0);
  function place(item: FurniturePlacement, repeating = false) {
    if (invalidId && item.id !== invalidId) return;
    const previous = placements.find(p => p.id === item.id);
    const items = moveStack(placements, item);
    const blocked = invalidPlacement(items, item.id);
    const action = !previous ? "add" : item.bedHeight !== previous.bedHeight ? "height" :
      item.color !== previous.color || item.furnitureId !== previous.furnitureId ? "customize" :
      item.rotation !== previous.rotation ? "rotate" :
      item.x !== previous.x || item.z !== previous.z ? "move" : "shelf";
    const changed = action !== "shelf" || item.elevation !== previous?.elevation || item.supportId !== previous?.supportId;
    if (changed && (!repeating || performance.now() - lastNudge.current >= 1000)) {
      lastNudge.current = performance.now();
      track("furniture_edit", { ...itemInfo(item.furnitureId), action, blocked: !!blocked, height: item.bedHeight });
    }
    if (blocked && action === "height") {
      return update({ message: "There isn’t enough clearance at that bed height." });
    }
    commit(items, item.id, "", layout.id, blocked);
  }
  function rotate(degrees: number, align = true, repeating = false) {
    if (active) place(rotatePlacement(room!, active, active.rotation + degrees, align).item, repeating);
  }
  function addFurniture(furnitureId: FurnitureId, pointer?: number) {
    if (invalidId) return;
    if (view === "walk") setView("perspective");
    setShowFurniture(true);
    track("placement_start", { ...itemInfo(furnitureId), method: pointer === undefined ? "button" : "drag" });
    update({ pending: { item: { id: `added-${crypto.randomUUID()}`, furnitureId, rotation: 0, x: 0, z: 0 }, pointer } });
  }
  function cancelPlacement() {
    if (pending) track("placement_cancel", itemInfo(pending.item.furnitureId));
    update({ pending: undefined });
  }
  function duplicate() {
    if (!active || invalidId) return;
    track("furniture_edit", { ...itemInfo(active.furnitureId), action: "duplicate" });
    if (isBedding(active)) {
      update({ pending: { item: { ...active, id: `added-${crypto.randomUUID()}`, supportId: undefined } } });
      return;
    }
    const { furnitureId, x: x0, z: z0 } = active;
    const bounds = roomBounds({ ...room!, attachedSpaces: [] });
    const candidates: FurniturePlacement[] = [];
    const id = `added-${crypto.randomUUID()}`;
    const seed = { ...active, id, elevation: 0, supportId: undefined };
    for (const top of counterSurfaces(room!, seed)) {
      const fit = fitSurface(top, { ...seed, x: top.x, z: top.z });
      if (fit) candidates.push(fit);
    }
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
    track("furniture_edit", { ...itemInfo(active.furnitureId), action: "remove" });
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
      track("layout_action", { action: "save", success: true });
      update({ message: "Saved in this browser. Reopen it from My Rooms.", saved: placements, hasSave: true });
    } catch {
      track("layout_action", { action: "save", success: false });
      update({ message: "Could not save. Allow browser storage and try again." });
    }
  }
  function reset() {
    try {
      localStorage.removeItem(key);
    } catch {
      track("layout_action", { action: "reset", success: false });
      return update({ message: "Could not reset the saved layout on this device." });
    }
    track("layout_action", { action: "reset", success: true });
    commit(layout.furniture, null, "Starting layout restored.");
    update({ saved: layout.furniture, hasSave: false, message: "Starting layout restored." });
  }

  const warning = active && room && clearanceWarning(room, placements, active);
  return { room, failed, retry: () => { track("retry", { stage: "room" }); setAttempt(n => n + 1); }, exampleTitle: example && loaded ? roomTypeLabel(loaded.room) : undefined, layout, layouts, placements, selected, invalidId, message: invalidId ? `${warning ?? "Invalid placement"}. Move, remove or undo.` : warning || edit?.message || "", hasSave: !!edit?.hasSave, dirty: edit?.saved !== placements, active,
    showFurniture, setShowFurniture, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    pending, cancelPlacement, changeLayout, select, place, rotate, duplicate, addFurniture, removeFurniture, save, reset,
    undo, redo, canUndo: !!edit?.past.length, canRedo: !!edit?.future.length };
}
