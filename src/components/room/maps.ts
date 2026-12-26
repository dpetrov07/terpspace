import { useLoader } from "@react-three/fiber";
import { TextureLoader } from "three";

// R3F caches a whole batch, including failures. Clear the batches on a failed
// view so retry can make a new request instead of replaying a rejected promise.
const batches = new Map<string, string[]>();

export function useMaps(paths: string[]) {
  batches.set(paths.join("|"), paths);
  return useLoader(TextureLoader, paths);
}

export function clearMaps() {
  for (const paths of batches.values()) useLoader.clear(TextureLoader, paths);
  batches.clear();
}
