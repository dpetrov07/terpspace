import { DataTexture, RepeatWrapping, SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter } from "three";
import { inches } from "@/data/units";
import type { Opening } from "@/data/room";

// Slab and wall-face UVs are measured in metres. Use two courses per repeat.
export function institutionalTexture(blocks: boolean) {
  const size = 512;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 26;
  for (let y = 0; y < size; y++) {
    const course = Math.floor(y / (size / 2));
    const v = y % (size / 2);
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const u = (x + (blocks ? course * size / 2 : 0)) % size;
      const distance = Math.min(u, size - u, v, size / 2 - v);
      const seam = blocks ? Math.max(0, 1 - distance / 6) : Math.max(0, 1 - distance / 1.5);
      const value = 249 - seam * (blocks ? 48 : 30) + (seed / 4294967296 - .5) * (blocks ? 10 : 7);
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  }
  const map = new DataTexture(pixels, size, size);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(1 / inches(blocks ? 16 : 12), 1 / inches(blocks ? 16 : 24));
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function TraditionalWindow({ opening, depth }: { opening: Opening; depth: number }) {
  const { width, height } = opening;
  const jamb = Math.min(inches(1.6), (width - (opening.innerWidth ?? width - inches(2.5))) / 2);
  const rail = inches(1.25);
  const clear = width - 2 * jamb;
  const paneHeight = height / 2 - rail * 1.5;
  const frameZ = -depth * .64;
  const frameDepth = inches(1.5);
  const blindZ = -inches(1.1);
  const head = height / 2 - rail;
  const count = Math.floor((height - 2 * rail - inches(2)) / inches(1));
  const blindWidth = clear - inches(.5);
  return <>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * (width - jamb) / 2, 0, -depth / 2]}>
        <boxGeometry args={[jamb, height, depth]} />
        <meshStandardMaterial color="#fafaf6" />
      </mesh>
      <mesh position={[0, side * (height - rail) / 2, -depth / 2]}>
        <boxGeometry args={[clear, rail, depth]} />
        <meshStandardMaterial color="#fafaf6" />
      </mesh>
      <mesh position={[0, side * (paneHeight + rail) / 2, frameZ]}>
        <boxGeometry args={[clear, paneHeight, inches(.15)]} />
        <meshPhysicalMaterial color="#e3f1f5" roughness={.18} transparent opacity={.25} depthWrite={false} />
      </mesh>
    </group>)}
    <mesh position={[0, 0, frameZ]}>
      <boxGeometry args={[clear, rail, frameDepth]} />
      <meshStandardMaterial color="#f7f7f4" />
    </mesh>
    <mesh position={[0, -height / 2 + rail / 2, inches(.75)]} receiveShadow>
      <boxGeometry args={[width, rail, inches(1.5)]} />
      <meshStandardMaterial color="#f5f4ef" />
    </mesh>
    <mesh position={[0, head - inches(.65), blindZ]}>
      <boxGeometry args={[clear, inches(1.3), inches(1.5)]} />
      <meshStandardMaterial color="#e7e7e2" />
    </mesh>
    {Array.from({ length: count }, (_, i) => <mesh key={i} position={[0, head - inches(2 + i), blindZ]} rotation={[.24, 0, 0]}>
      <boxGeometry args={[blindWidth, inches(.045), inches(1)]} />
      <meshStandardMaterial color="#f1f1ed" roughness={.74} />
    </mesh>)}
    <mesh position={[0, head - inches(count + 1.6), blindZ]}>
      <boxGeometry args={[blindWidth, inches(.4), inches(.9)]} />
      <meshStandardMaterial color="#dbdcd7" />
    </mesh>
    {[-1, 1].map(side => <mesh key={side} position={[side * clear * .36, head - inches(1.3 + count / 2), blindZ + inches(.58)]}>
      <cylinderGeometry args={[.001, .001, inches(count), 6]} />
      <meshStandardMaterial color="#d4d4cf" />
    </mesh>)}
  </>;
}
