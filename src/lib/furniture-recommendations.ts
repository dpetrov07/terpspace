import { furniture, type FurnitureId } from "@/data/furniture";
import { isProductId, products, type ProductCategory, type ProductId } from "@/data/products";
import type { FurniturePlacement, Point, Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { inches } from "@/data/units";
import {
  canPlaceFurniture, cubbies, fitSurface, isBedding, itemHeight,
  portable, previewPlacement, surface, turn, walkingClearance, type Rect,
} from "./furniture-placement";

const productIds = Object.keys(products) as ProductId[];

const usefulness: Partial<Record<ProductCategory, number>> = {
  underbed: 16, storage: 14, "mini-fridge": 20, lamp: 14, shelving: 15,
  drawers: 13, nightstand: 13, "desk-accessory": 13, "tower-fan": 12, hamper: 12,
  microwave: 11, rug: 11, topper: 10, bin: 10, "monitor-stand": 10, decor: 4,
};
const groups: Record<string, string | undefined> = {
  underbed: "storage", drawers: "storage", cart: "storage",
  "desk-accessory": "desk", "monitor-stand": "desk",
  topper: "bedding", pillow: "bedding", blanket: "bedding",
  chair: "seating",
};
const groupOf = (id: FurnitureId) => {
  const { category } = furniture[id];
  return groups[category] ?? category;
};

function* spots(box: Rect & { rotation: number }, width: number, depth: number, divisions: number): Generator<Point> {
  const x = (box.width - width) / 2, z = (box.depth - depth) / 2;
  if (x < -1e-6 || z < -1e-6) return;
  yield { x: box.x, z: box.z };
  for (let i = 0; i <= divisions; i++) {
    for (let j = 0; j <= divisions; j++) {
      if (i * 2 === divisions && j * 2 === divisions) continue;
      const offset = turn({ x: x * (2 * i / divisions - 1), z: z * (2 * j / divisions - 1) }, box.rotation);
      yield { x: box.x + offset.x, z: box.z + offset.z };
    }
  }
}

function findFit(room: Room, area: Rect & { rotation: number }, item: FurniturePlacement) {
  const placed = room.defaultLayout.furniture;
  const { length, depth, height } = furniture[item.furnitureId].dimensions;
  const valid = (candidate: FurniturePlacement) => canPlaceFurniture(room, placed, candidate);
  if (height && height > room.height) return;

  const { category } = furniture[item.furnitureId];
  if (category === "underbed" || category === "storage") {
    for (const bed of placed) {
      if (furniture[bed.furnitureId].category !== "bed") continue;
      const size = furniture[bed.furnitureId].dimensions;
      const box = { ...bed, width: size.length, depth: size.depth };
      for (const angle of [0, 90]) {
        const rotation = (bed.rotation + angle) % 360;
        for (const point of spots(box, angle ? depth : length, angle ? length : depth, 2)) {
          if (valid({ ...item, ...point, rotation })) {
            return { bonus: 10 + Math.min(8, itemHeight(item) / inches(2)), hint: "Fits under your bed" };
          }
        }
      }
    }
  }

  const bedding = isBedding(item);
  if (portable(item)) {
    for (const base of placed) {
      const top = surface(base, item);
      if (!top) continue;
      for (const support of [top, ...cubbies(base, item)]) {
        for (const angle of [0, 90]) {
          const rotation = (support.rotation + angle) % 360;
          for (const point of spots(support, angle ? depth : length, angle ? length : depth, 2)) {
            const fit = fitSurface(support, { ...item, ...point, rotation });
            if (fit && (bedding ? previewPlacement(room, fit).valid : valid(fit))) {
              return { bonus: 9, hint: bedding ? "Fits on your bed" : "Fits on existing furniture" };
            }
          }
        }
      }
    }
  }
  if (bedding) return;

  let found = false;
  for (const rotation of [0, 90]) {
    for (const point of spots(area, rotation ? depth : length, rotation ? length : depth, 10)) {
      if (!valid({ ...item, ...point, rotation })) continue;
      if (found) return { bonus: 2 };
      found = true;
    }
  }
  return found ? { bonus: 0 } : undefined;
}

export type FurnitureRecommendation = { id: FurnitureId; hint?: string };

export function recommendFurniture(room: Room, available: readonly FurnitureId[] = []): FurnitureRecommendation[] {
  const bounds = roomBounds({ ...room, attachedSpaces: [] });
  const area = { x: bounds.centerX, z: bounds.centerZ, width: bounds.width, depth: bounds.depth, rotation: 0 };
  const placed = room.defaultLayout.furniture;
  const occupied = new Map<string, number>();
  const placedIds = new Set(placed.map(item => item.id));
  const placedNames = new Set(placed.map(item => furniture[item.furnitureId].name));
  for (const item of placed) {
    const group = groupOf(item.furnitureId);
    occupied.set(group, (occupied.get(group) ?? 0) + 1);
  }

  const walkable = walkingClearance(room, true);
  const sample = [...spots(area, 0, 0, 10)];
  const freeArea = area.width * area.depth * sample.filter(walkable).length / Math.max(sample.length, 1);
  let probeId = "catalog-probe";
  while (placedIds.has(probeId)) probeId += "-";

  const ranked = [...productIds, ...available].map(id => {
    const product = isProductId(id) ? products[id] : undefined;
    const name = furniture[id].name;
    const group = groupOf(id);
    const { length, depth } = furniture[id].dimensions;
    const fit = findFit(room, area, { id: probeId, furnitureId: id, x: 0, z: 0, rotation: 0 });
    const price = product?.regularPriceUsd;
    const affordability = price == null ? 5 : 12 / (1 + price / 25);
    const floorCost = fit?.hint || furniture[id].category === "rug" ? 0 : Math.min(16, 40 * length * depth / Math.max(.25, freeArea));
    const score = (product ? usefulness[product.category] ?? 8 : 5) + affordability + (fit?.bonus ?? 0) - floorCost
      - 4 * (occupied.get(group) ?? 0) - (placedNames.has(name) ? 9 : 0);
    return { id, name, group, score, fits: !!fit, hint: fit ? fit.hint : "No fit found in this layout" };
  });

  const compare = (a: typeof ranked[number], b: typeof ranked[number]) =>
    Number(b.fits) - Number(a.fits) || b.score - a.score || a.id.localeCompare(b.id);
  const groupsSeen = new Map<string, number>();
  const variantsSeen = new Map<string, number>();
  for (const item of ranked.sort(compare)) {
    const groupCount = groupsSeen.get(item.group) ?? 0;
    const variantCount = variantsSeen.get(item.name) ?? 0;
    item.score -= 11 * groupCount + 8 * variantCount;
    groupsSeen.set(item.group, groupCount + 1);
    variantsSeen.set(item.name, variantCount + 1);
  }
  return ranked.sort(compare).map(({ id, hint }) => ({ id, hint }));
}
