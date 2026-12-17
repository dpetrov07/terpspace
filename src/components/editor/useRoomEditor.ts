"use client";

import { useEffect, useState } from "react";
import { furniture, type FurnitureId } from "@/data/furniture";
import { isProductId } from "@/data/products";
import { loadRoom, roomIndex } from "@/data/rooms";
import type { FurnitureLayout } from "@/data/buildings/pyon-chen/layouts";
import { inches } from "@/data/units";
import { roomBounds } from "@/data/room-geometry";
import { canPlaceFurniture } from "@/lib/furniture-placement";
import type { FurniturePlacement, Room } from "@/data/room";

const storageKey = (roomId: string) => `umd-room-layout:v1:${roomId}`;

type Edit = { roomId: string; furniture: FurniturePlacement[]; selected: string | null; message: string; dirty: boolean; invalid?: { original: FurniturePlacement; dirty: boolean } };

function readSaved(room: Room) {
  try {
    const raw = localStorage.getItem(storageKey(room.id));
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const saved = data as { version?: unknown; layoutId?: unknown; furniture?: unknown };
    if (saved.version !== 1 || typeof saved.layoutId !== "string" || !Array.isArray(saved.furniture)) return null;
    const items = saved.furniture as FurniturePlacement[];
    if (new Set(items.map((item) => item?.id)).size !== items.length || !items.every((item) =>
      item && typeof item.id === "string" && typeof item.furnitureId === "string" && item.furnitureId in furniture &&
      furniture[item.furnitureId].category !== "mattress" && (isProductId(item.furnitureId) || furniture[item.furnitureId].buildingId === room.buildingId) && Number.isFinite(item.x) && Number.isFinite(item.z) &&
      Number.isInteger(item.rotation) && item.rotation >= 0 && item.rotation < 360 && item.rotation % 90 === 0)) return null;
    if (!items.every((item) => canPlaceFurniture(room!, items, item))) return null;
    return { layoutId: saved.layoutId, furniture: items };
  } catch { return null; }
}

export function useRoomEditor() {
  const [roomId, setRoomId] = useState(roomIndex[0].id);
  const [showFurniture, setShowFurniture] = useState(true);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const [addId, setAddId] = useState<FurnitureId>("pyon-chen-desk");
  const [view, setView] = useState<"perspective" | "top">("perspective");
  const [wallMode, setWallMode] = useState<"adaptive" | "transparent">("adaptive");
  const [resetViewKey, setResetViewKey] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [loaded, setLoaded] = useState<{ room: Room; layouts: FurnitureLayout[] } | null>(null);
  const definition = loaded?.room.id === roomId ? loaded.room : undefined;
  const layouts = loaded?.layouts ?? [];
  const layout = layouts.find((candidate) => candidate.id === layoutId) ?? layouts[0];
  const placements = edit?.roomId === roomId ? edit.furniture : layout?.furniture ?? [];
  const selected = edit?.roomId === roomId ? edit.selected : placements[0]?.id ?? null;
  const message = edit?.roomId === roomId ? edit.message : "";
  const dirty = edit?.roomId === roomId && edit.dirty;
  const invalid = edit?.roomId === roomId ? edit.invalid : undefined;
  const room = definition ? { ...definition, defaultLayout: { source: layout.source, furniture: placements } } : null;
  const bounds = room ? roomBounds(room) : { centerX: 0, centerZ: 0, width: 0, depth: 0 };
  const active = placements.find((item) => item.id === selected);
  const availableFurniture = (Object.keys(furniture) as FurnitureId[]).filter((id) => !isProductId(id) && furniture[id].buildingId === room?.buildingId && furniture[id].category !== "mattress");
  const selectedAddId = availableFurniture.includes(addId) ? addId : availableFurniture[0];

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("room");
    if (requested && roomIndex.some((candidate) => candidate.id === requested)) setRoomId(requested);
  }, []);

  useEffect(() => {
    if (!definition) return;
    const saved = readSaved(definition);
    setLayoutId(saved?.layoutId ?? null);
    setEdit(saved ? { roomId, furniture: saved.furniture, selected: saved.furniture[0]?.id ?? null, message: "Saved layout loaded.", dirty: false } : null);
  }, [roomId, definition]);

  useEffect(() => {
    if (!invalid) return;
    const url = window.location.href;
    const state = window.history.state;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const blockBack = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.history.pushState(state, "", url);
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("popstate", blockBack, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("popstate", blockBack, true);
    };
  }, [Boolean(invalid)]);

  useEffect(() => { let active = true; setLoaded(null); loadRoom(roomId).then((result) => { if (active) setLoaded(result); }); return () => { active = false; }; }, [roomId]);

  function changeLayout(id: string) {
    if (invalid) return;
    const next = layouts.find((candidate) => candidate.id === id)!;
    setLayoutId(id);
    setEdit({ roomId, furniture: next.furniture, selected: null, message: "Starting layout selected. Save to keep it for this room.", dirty: true });
  }
  function select(id: string | null) {
    if (invalid) return;
    setEdit({ roomId, furniture: placements, selected: id, message: "", dirty: Boolean(dirty) });
  }
  function place(item: FurniturePlacement) {
    if (invalid && selected !== item.id) return;
    const fits = canPlaceFurniture(room!, placements, item);
    const original = invalid ?? { original: placements.find((current) => current.id === item.id)!, dirty: Boolean(dirty) };
    setEdit({ roomId, furniture: placements.map((current) => current.id === item.id ? item : current), selected: item.id,
      message: fits ? "" : "Placement blocked. Move or rotate this item until it fits, or revert its placement.", dirty: fits ? true : original.dirty,
      invalid: fits ? undefined : original });
  }
  function move(item: FurniturePlacement) {
    if (invalid) {
      place(item);
      return true;
    }
    if (!canPlaceFurniture(room!, placements, item)) return false;
    setEdit({ roomId, furniture: placements.map((current) => current.id === item.id ? item : current), selected: item.id, message: "", dirty: true });
    return true;
  }
  function rotate(degrees: number) {
    if (!active) return;
    place({ ...active, rotation: (active.rotation + degrees + 360) % 360 });
  }
  function cancelPlacement() {
    if (!invalid) return;
    setEdit({ roomId, furniture: placements.map((item) => item.id === invalid.original.id ? invalid.original : item), selected: invalid.original.id, message: "Placement canceled.", dirty: invalid.dirty });
  }
  function addFurniture() {
    if (invalid || !selectedAddId) return;
    const candidates: FurniturePlacement[] = [];
    const id = `added-${crypto.randomUUID()}`;
    for (const rotation of [0, 90]) for (let x = bounds.centerX - bounds.width / 2; x <= bounds.centerX + bounds.width / 2; x += inches(6)) for (let z = bounds.centerZ - bounds.depth / 2; z <= bounds.centerZ + bounds.depth / 2; z += inches(6)) {
      candidates.push({ id, furnitureId: selectedAddId, x, z, rotation });
    }
    candidates.sort((a, b) => (a.x - bounds.centerX) ** 2 + (a.z - bounds.centerZ) ** 2 - (b.x - bounds.centerX) ** 2 - (b.z - bounds.centerZ) ** 2);
    const item = candidates.find((candidate) => canPlaceFurniture(room!, placements, candidate));
    if (!item) { setEdit({ roomId, furniture: placements, selected, message: `No clear spot for ${furniture[selectedAddId].name.toLowerCase()}.`, dirty: Boolean(dirty) }); return; }
    setShowFurniture(true);
    setEdit({ roomId, furniture: [...placements, item], selected: item.id, message: `${furniture[selectedAddId].name} added. Drag to position it.`, dirty: true });
  }
  function removeFurniture() {
    if (!active || invalid) return;
    setEdit({ roomId, furniture: placements.filter((item) => item.id !== active.id), selected: null, message: `${furniture[active.furnitureId].name} removed.`, dirty: true });
  }
  function save() {
    if (invalid) return;
    try {
      localStorage.setItem(storageKey(roomId), JSON.stringify({ version: 1, layoutId: layout.id, furniture: placements }));
      setEdit({ roomId, furniture: placements, selected, message: "Layout saved on this device.", dirty: false });
    } catch { setEdit({ roomId, furniture: placements, selected, message: "Could not save on this device.", dirty: Boolean(dirty) }); }
  }
  function reset() {
    if (invalid) return;
    try { localStorage.removeItem(storageKey(roomId)); } catch { /* Storage may be unavailable. */ }
    setEdit({ roomId, furniture: layout.furniture, selected: null, message: "Starting layout restored.", dirty: false });
  }

  return { room, roomId, layout, layouts, placements, selected, message, dirty, invalid, active,
    availableFurniture, selectedAddId, showFurniture, setShowFurniture, setAddId, view, setView, wallMode, setWallMode, resetViewKey, setResetViewKey,
    changeLayout, select, move, rotate, cancelPlacement, addFurniture, removeFurniture, save, reset };
}
