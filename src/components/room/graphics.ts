import { createContext, useEffect, useState } from "react";

export const settings = ["Auto", "Low", "Medium", "High"] as const;
export type Quality = typeof settings[number];
export type Tier = Exclude<Quality, "Auto">;
const key = "terpspace-portfolio:graphics";

export function preference(): Quality {
  try {
    const value = localStorage.getItem(key);
    if (settings.includes(value as Quality)) return value as Quality;
  } catch {}
  return "Auto";
}

export function saveQuality(value: Quality) {
  try { localStorage.setItem(key, value); } catch {}
}

export function initialTier(quality: Quality): Tier {
  if (quality !== "Auto") return quality;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if ((memory && memory <= 2) || navigator.hardwareConcurrency <= 2) return "Low";
  if ((memory && memory <= 4) || navigator.hardwareConcurrency <= 4 || matchMedia("(pointer: coarse)").matches) return "Medium";
  return "High";
}

export const Graphics = createContext<{ tier: Tier; tour: boolean; attempt: number; modelFailed?: () => void }>({
  tier: "High", tour: false, attempt: 0,
});

export function usePaused() {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const update = () => setPaused(document.hidden || !!document.querySelector("dialog[open]"));
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true, childList: true });
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return paused;
}
