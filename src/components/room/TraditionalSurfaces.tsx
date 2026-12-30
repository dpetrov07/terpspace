import { DataTexture, RepeatWrapping, SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, MeshBasicMaterial, Matrix4 } from "three";
import { inches } from "@/data/units";
import type { Opening } from "@/data/room";
import { useLayoutEffect, useRef } from "react";
import type { InstancedMesh } from "three";

// Slab and wall-face UVs are measured in metres. Use two courses per repeat.
export function institutionalTexture(blocks: boolean, seamless = false) {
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
      const seam = seamless ? 0 : blocks ? Math.max(0, 1 - distance / 6) : Math.max(0, 1 - distance / 1.5);
      const value = 249 - seam * (blocks ? 48 : 30) + (seed / 4294967296 - .5) * (seamless ? 44 : blocks ? 10 : 7);
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  }
  return surfaceMap(pixels, size, inches(blocks ? 16 : 12), inches(blocks ? 16 : 24));
}

function surfaceMap(pixels: Uint8Array, size: number, width: number, height: number, color = true) {
  const map = new DataTexture(pixels, size, size);
  if (color) map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(1 / width, 1 / height);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const contact = (() => {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = Math.abs((x + .5) / size - .5) * 2;
    const v = Math.abs((y + .5) / size - .5) * 2;
    const falloff = Math.min(1, Math.max(0, (1 - Math.max(u, v)) / .32));
    pixels[(y * size + x) * 4 + 3] = Math.round(255 * falloff ** 2 * (3 - 2 * falloff));
  }
  const map = new DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: .19 });
})();

export function ContactShadow({ width, depth }: { width: number; depth: number }) {
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, .002, 0]} material={contact} raycast={() => null}>
    <planeGeometry args={[width * 1.23, depth * 1.23]} />
  </mesh>;
}

export function mattressFinish() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x * Math.PI * 2 / size, v = y * Math.PI * 2 / size;
    const folds = Math.sin(5 * u + 2 * Math.sin(v)) * Math.sin(2 * v + u) + .5 * Math.sin(9 * v - 3 * u);
    const height = Math.round(128 + 42 * folds + 5 * Math.sin(31 * u + 23 * v));
    pixels.set([height, 222 + Math.round(15 * folds), 0, 255], (y * size + x) * 4);
  }
  const fabric = surfaceMap(pixels, size, .68, .51, false);
  return { bumpMap: fabric, bumpScale: .003, roughnessMap: fabric };
}

// Keep a narrow, antialiased joint even when a tile spans only a few screen pixels.
// UVs already include the texture repeat. The grid is part of the lit surface.
function tileJoints(material: MeshStandardMaterial, tilesPerRepeat: number, halfWidth: number, contrast: number, pixelHalfWidth: number) {
  material.onBeforeCompile = shader => {
    shader.uniforms.tileGrid = { value: tilesPerRepeat };
    shader.uniforms.jointWidth = { value: halfWidth };
    shader.uniforms.jointContrast = { value: contrast };
    shader.uniforms.jointPixelWidth = { value: pixelHalfWidth };
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_pars_fragment>", `
      #include <map_pars_fragment>
      uniform float tileGrid;
      uniform float jointWidth;
      uniform float jointContrast;
      uniform float jointPixelWidth;
    `).replace("#include <map_fragment>", `
      #include <map_fragment>
      vec2 tileUV = vMapUv * tileGrid;
      vec2 footprint = max(fwidth(tileUV), vec2(0.00001));
      vec2 edgeDistance = abs(fract(tileUV + 0.5) - 0.5);
      vec2 halfJoint = max(vec2(jointWidth), jointPixelWidth * footprint);
      vec2 joint = 1.0 - smoothstep(halfJoint - 0.5 * footprint, halfJoint + 0.5 * footprint, edgeDistance);
      joint *= 1.0 - smoothstep(vec2(0.25), vec2(0.5), footprint);
      float seam = max(joint.x, joint.y);
      diffuseColor.rgb *= 1.0 - seam * jointContrast;
    `).replace("#include <roughnessmap_fragment>", `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.85, seam);
    `);
  };
  return material;
}

export function vinylFloor(finish: "gray" | "cream") {
  const gray = finish === "gray";
  const base = gray ? [199, 202, 203] : [224, 214, 194];
  const size = 512;
  const color = new Uint8Array(size * size * 4);
  const finishMap = new Uint8Array(color.length);
  let seed = 26;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // A four-by-four repeat keeps the seams and chips visible in the smaller mip levels.
  const tint = Array.from({ length: 16 }, () => Math.round((random() - .5) * 7));
  const chips = Array.from({ length: 256 * 256 }, () => random() < .07 ? (random() - .7) * (gray ? 39 : 28) : 0);
  const grain = Array.from({ length: 64 * 64 }, () => (random() - .5) * 8);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const speckle = chips[(y >> 1) * 256 + (x >> 1)];
    const noise = random() - .5;
    const variation = Math.round(tint[(y >> 7) * 4 + (x >> 7)] + grain[(y >> 3) * 64 + (x >> 3)]
      + speckle + noise * 9);
    for (let c = 0; c < 3; c++) color[i + c] = base[c] + variation;
    color[i + 3] = 255;
    finishMap[i] = Math.round(128 + noise * 12 + speckle * .4);
    finishMap[i + 1] = Math.round(124 + noise * 18 - speckle * .45);
    finishMap[i + 3] = 255;
  }
  const repeat = inches(48);
  const detail = surfaceMap(finishMap, size, repeat, repeat, false);
  return tileJoints(new MeshStandardMaterial({
    map: surfaceMap(color, size, repeat, repeat), roughnessMap: detail, roughness: .89,
    bumpMap: detail, bumpScale: .0008,
  }), 4, .0021, .19, .22);
}

const blindPaint = new MeshStandardMaterial({ color: "#e8e6df", roughness: .69 });
const railPaint = new MeshStandardMaterial({ color: "#d8d7cf", roughness: .54 });

function Blinds({ width, height }: { width: number; height: number }) {
  const slats = useRef<InstancedMesh>(null);
  const head = inches(1.4), pitch = inches(1.08), bottom = inches(.55);
  const count = Math.floor((height - head - bottom) / pitch);
  const top = height / 2 - head;
  const slatWidth = width - inches(.6);
  const z = inches(.95);
  useLayoutEffect(() => {
    const mesh = slats.current!;
    const transform = new Matrix4().makeRotationX(.28);
    for (let i = 0; i < count; i++) {
      transform.setPosition(0, top - pitch * (i + .5), 0);
      mesh.setMatrixAt(i, transform);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [count, pitch, top, slatWidth]);
  return <group position={[0, 0, z]}>
    <mesh receiveShadow castShadow material={railPaint} position={[0, top + head / 2, 0]}>
      <boxGeometry args={[width, head, inches(1.6)]} />
    </mesh>
    <instancedMesh ref={slats} args={[undefined, blindPaint, count]} receiveShadow>
      <boxGeometry args={[slatWidth, inches(.06), inches(1)]} />
    </instancedMesh>
    <mesh receiveShadow material={railPaint} position={[0, top - count * pitch - bottom / 2, 0]}>
      <boxGeometry args={[slatWidth, bottom, inches(1.2)]} />
    </mesh>
    {[-1, 1].map(side => <mesh key={side} material={railPaint} position={[side * width * .35, top - count * pitch / 2, inches(.55)]}>
      <cylinderGeometry args={[.001, .001, count * pitch, 6]} />
    </mesh>)}
  </group>;
}

export function TraditionalWindow({ opening, depth, suite }: { opening: Opening; depth: number; suite: boolean }) {
  const { width, height } = opening;
  const jamb = (width - (opening.innerWidth ?? width - inches(2.5))) / 2;
  const rail = inches(1.25);
  const clear = width - 2 * jamb;
  const paneHeight = height / 2 - rail * 1.5;
  const frameDepth = Math.min(depth, inches(1.5));
  const frameZ = -depth / 2;
  const trim = suite ? "#6c5544" : "#e7e6de";
  return <>
    {[-1, 1].map(side => <group key={side}>
      <mesh receiveShadow position={[side * (width - jamb) / 2, 0, frameZ]}>
        <boxGeometry args={[jamb, height, depth]} />
        <meshStandardMaterial color="#e7e6de" roughness={.68} />
      </mesh>
      <mesh receiveShadow position={[0, side * (height - rail) / 2, frameZ]}>
        <boxGeometry args={[clear, rail, frameDepth]} />
        <meshStandardMaterial color={trim} roughness={.54} />
      </mesh>
      <mesh position={[0, side * (paneHeight + rail) / 2, frameZ]}>
        <boxGeometry args={[clear, paneHeight, inches(.15)]} />
        <meshPhysicalMaterial color="#b4d0d8" roughness={.22} transparent opacity={.27} depthWrite={false} />
      </mesh>
    </group>)}
    <mesh castShadow receiveShadow position={[0, 0, frameZ]}>
      <boxGeometry args={[clear, rail, frameDepth]} />
      <meshStandardMaterial color={trim} roughness={.54} />
    </mesh>
    {suite && <mesh castShadow receiveShadow position={[0, 0, frameZ]}>
      <boxGeometry args={[inches(1.4), height - 2 * rail, frameDepth + .002]} />
      <meshStandardMaterial color={trim} roughness={.54} />
    </mesh>}
    <mesh castShadow receiveShadow position={[0, -height / 2 + rail / 2, inches(.8)]}>
      <boxGeometry args={[width, rail, inches(1.6)]} />
      <meshStandardMaterial color="#f5f4ef" roughness={.56} />
    </mesh>
    <Blinds width={clear} height={height - 2 * rail} />
  </>;
}
