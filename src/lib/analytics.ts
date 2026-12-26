import type { Quality } from "@/components/room/graphics";
import type { Room } from "@/data/room";
import type { ProductId } from "@/data/products";

type Context = { hall?: string; roomType?: "single" | "double"; quality?: Quality };
type Item = { product?: ProductId; category: string; retailer?: string };
type Events = {
  home_visit: {};
  home_look: {};
  page_view: { page: string };
  tour_ready: {};
  intro: { outcome: "completed" | "skipped" | "bypassed" };
  tour_fallback: { reason: "timeout" | "performance" | "webgl" | "load" };
  navigation: { target: "back" | "halls" | "home" | "planner" | "change_room" | "about" | "privacy" | "contact" | "credits" };
  home_panel: { panel: "How It Works" | "My Rooms"; saved?: number };
  saved_room_open: { hall: string };
  hall_search: { results: number };
  hall_select: { hall: string; searched: boolean };
  room_type: { hall: string; roomType: "single" | "double"; source: "default" | "selected" };
  editor_launch: { source: "hall" | "planner" | "saved" };
  editor_loaded: { saved: boolean; invalid: boolean };
  editor_ready: { tier: string };
  editor_exit: { dirty: boolean; edited: boolean; saved: boolean; seconds: number };
  tutorial: { action: "shown" | "dismissed" | "done" };
  catalog_open: {};
  catalog_page: { page: number };
  furniture_search: { results: number; category: string; retailer: string };
  furniture_filter: { category?: string; retailer?: string };
  product_view: Item;
  placement_start: Item & { method: "drag" | "button" };
  placement_cancel: Item;
  furniture_edit: Item & {
    action: "add" | "move" | "rotate" | "height" | "customize" | "shelf" | "remove" | "duplicate";
    blocked?: boolean; height?: string;
  };
  layout_action: { action: "undo" | "redo" | "preset" | "save" | "reset"; success?: boolean };
  camera: { mode: "top" | "perspective" | "walk" | "reset" | "preview_reset" };
  walk_used: { input: "keyboard" | "look" };
  display: { option: "lighting" | "walls" | "furniture"; enabled: boolean };
  graphics: { quality: Quality; tier?: string };
  shopping_open: { count: number };
  shopping_owned: Item & { owned: boolean; success: boolean };
  shopping_copy: { success: boolean; count: number };
  retailer_click: Item & { source: "list" | "detail" | "items" };
  feedback: { action: "open" | "submit" | "success" | "failure" };
  load_failure: { stage: "room" | "preview" | "viewer" | "models" | "webgl"; reason?: string };
  retry: { stage: "room" | "preview" | "viewer" | "models" | "tour" };
};

let context: Context = {};
export function roomContext(room: Room, label: string, quality?: Quality) {
  return { hall: room.buildingId, roomType: label === "Double Room" ? "double" as const : "single" as const, quality };
}

export function setContext(value: Context) {
  context = value;
}

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
let client: ReturnType<typeof loadAnalytics> | undefined;
const fields = new Set([
  "distinct_id", "$session_id", "$window_id", "$process_person_profile",
  "hall", "roomType", "quality", "device", "page", "outcome", "reason", "target", "panel", "saved",
  "results", "searched", "source", "invalid", "tier", "dirty", "edited", "seconds", "action",
  "category", "retailer", "product", "method", "blocked", "height", "success", "mode", "input",
  "option", "enabled", "count", "owned", "stage",
]);

function loadAnalytics() {
  return import("posthog-js/dist/module.slim.no-external").then(({ default: posthog }) => {
    posthog.init(key!, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      persistence: "localStorage",
      person_profiles: "never",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      save_referrer: false,
      save_campaign_params: false,
      ip: false,
      before_send: payload => {
        if (!payload || payload.event.startsWith("$")) return null;
        // Keep anonymous journey IDs and explicit event fields only.
        const properties = Object.fromEntries(Object.entries(payload.properties).filter(([name]) =>
          fields.has(name)));
        return { event: payload.event, uuid: payload.uuid, timestamp: payload.timestamp, properties };
      },
    });
    return posthog;
  });
}

export function track<K extends keyof Events>(name: K, properties: Events[K] & Context) {
  if (process.env.NEXT_PUBLIC_MONITORING !== "true" || !key) return;
  const device = matchMedia("(max-width: 767px)").matches ? "mobile" :
    matchMedia("(pointer: coarse)").matches ? "tablet" : "desktop";
  const data = { ...(name === "page_view" ? {} : context), device, ...properties };
  client ??= loadAnalytics();
  void client.then(posthog => posthog.capture(name, data)).catch(() => {
    client = undefined;
  });
}
