import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useMaps } from "./maps";
import { Graphics, type Tier } from "./graphics";
import { DirectionalLight, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { openingRect } from "@/lib/furniture-placement";
import { traditionalHalls } from "@/data/buildings/traditional";
import { suiteHalls } from "@/data/buildings/suite";

type Rendering = {
  auto: boolean;
  setTier: (tier: Tier) => void;
  onReady: () => void;
  fail: () => void;
};

function Occlusion({ closeContact, auto, setTier, onReady, fail }: Rendering & { closeContact: boolean }) {
  const { tier, tour } = useContext(Graphics);
  const high = tier === "High";
  const renderedFrames = useRef(0);
  const sample = useRef({ frames: 0, seconds: 0, fast: 0, slow: 0 });
  const { camera, scene, size, gl } = useThree();
  const pass = useMemo(() => {
    if (!high || !gl.extensions.has("EXT_color_buffer_float")) return null;
    const ao = new GTAOPass(scene, camera, 1, 1);
    ao.updateGtaoMaterial({ radius: closeContact ? .17 : .28, thickness: closeContact ? .12 : .21, samples: 12 });
    ao.updatePdMaterial({ radius: 3, depthPhi: closeContact ? .036 : .055, normalPhi: 4, samples: 8 });
    // Default output copies the composer's color buffer. We render color directly to the canvas.
    ao.output = GTAOPass.OUTPUT.Off;
    ao.blendMaterial.uniforms.intensity.value = .72;
    ao.blendMaterial.uniforms.tDiffuse.value = ao.gtaoMap;
    return { ao, blend: new FullScreenQuad(ao.blendMaterial) };
  }, [camera, gl, scene, closeContact, high]);
  useLayoutEffect(() => {
    const scale = Math.min(.75, 1100 / size.width);
    pass?.ao.setSize(Math.ceil(size.width * scale), Math.ceil(size.height * scale));
  }, [pass, size]);
  useEffect(() => () => {
    pass?.ao.gtaoMaterial.dispose();
    pass?.ao.pdMaterial.dispose();
    pass?.ao.blendMaterial.dispose();
    pass?.ao.dispose();
  }, [pass]);
  useFrame(({ frameloop, invalidate }, dt) => {
    if (frameloop === "never") return;
    try {
      if (pass) renderOcclusion(dt);
      else gl.render(scene, camera);
    } catch {
      fail();
      return;
    }
    if (renderedFrames.current === 0 && tour) {
      // Keep the still visible through the first frame of the resolved scene.
      renderedFrames.current++;
      invalidate();
      return;
    }
    if (renderedFrames.current < 2) {
      renderedFrames.current = 2;
      onReady();
      return;
    }
    // Demand frames after idle periods must not count as slow animation.
    const stats = sample.current;
    if (dt > .25 || dt <= 0) {
      sample.current = { frames: 0, seconds: 0, fast: 0, slow: 0 };
      return;
    }
    stats.frames++;
    stats.seconds += dt;
    if (stats.seconds < 1) return;
    const fps = stats.frames / stats.seconds;
    stats.frames = stats.seconds = 0;
    stats.slow = fps < 28 ? stats.slow + 1 : 0;
    stats.fast = fps >= 52 ? stats.fast + 1 : 0;
    if (tour && fps < 18 && (tier === "Low" || !auto)) {
      fail();
      return;
    }
    if (!auto) return;
    if (stats.slow >= 2 && tier !== "Low") {
      stats.slow = 0;
      setTier(high ? "Medium" : "Low");
    } else if (stats.fast >= 5 && !high) {
      stats.fast = 0;
      setTier(tier === "Low" ? "Medium" : "High");
    }
  }, 1);

  function renderOcclusion(dt: number) {
    if (!pass) return;
    // The normal pass overrides materials. Exclude faded walls, contact decals and selection overlays.
    const hidden: Mesh[] = [];
    scene.traverseVisible(node => {
      if (node instanceof Mesh && (node.material.transparent || "isReflector" in node)) hidden.push(node);
    });
    for (const mesh of hidden) mesh.visible = false;
    const autoShadow = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    try {
      pass.ao.render(gl, pass.ao.gtaoRenderTarget, pass.ao.pdRenderTarget, dt, false);
    } finally {
      gl.setRenderTarget(null);
      gl.shadowMap.autoUpdate = autoShadow;
      for (const mesh of hidden) mesh.visible = true;
    }
    gl.render(scene, camera);
    const autoClear = gl.autoClear;
    gl.autoClear = false;
    try {
      pass.blend.render(gl);
    } finally {
      gl.autoClear = autoClear;
    }
  }
  return null;
}

export function Interior({ room, evening, showFurniture, decorated, inside, ...rendering }: Rendering & { room: Room; decorated: boolean; inside: boolean; evening: boolean; showFurniture: boolean }) {
  const { scene, size, gl, invalidate } = useThree();
  const { tier } = useContext(Graphics);
  const low = tier === "Low";
  const shadowSize = tier !== "High" || size.width < 850 ? 1024 : 2048;
  useLayoutEffect(() => {
    const exposure = gl.toneMappingExposure;
    gl.toneMappingExposure = evening ? .94 : 1.02;
    return () => { gl.toneMappingExposure = exposure; };
  }, [gl, evening]);
  const sun = useRef<DirectionalLight>(null);
  const b = roomBounds(room);
  const span = Math.max(b.width, b.depth);
  const window = room.openings.find(o => o.kind === "window" && room.walls.some(w => w.id === o.wallId));
  const pane = window && openingRect(room, window.id, 0);
  const light = window && openingRect(room, window.id, 1.4);
  const direction = pane && light ? new Vector3(pane.x - light.x, 0, pane.z - light.z).normalize() : new Vector3(0, 0, -1);
  const position = new Vector3(b.centerX, 1, b.centerZ).addScaledVector(direction, span * 1.5)
    .addScaledVector(new Vector3(direction.z, .36, -direction.x), span * 1.29);
  if (!inside) position.y += span * 2;
  useLayoutEffect(() => {
    const target = sun.current!.target;
    target.position.set(b.centerX, 1, b.centerZ);
    scene.add(target);
    return () => { scene.remove(target); };
  }, [scene, b.centerX, b.centerZ, shadowSize]);
  useLayoutEffect(() => {
    sun.current!.shadow.needsUpdate = true;
    invalidate();
  }, [invalidate, tier, room.defaultLayout.furniture, showFurniture, decorated, shadowSize, evening, inside]);
  const reach = span * .85;
  const distance = position.distanceTo(new Vector3(b.centerX, 1, b.centerZ));
  const texel = 2 * reach / shadowSize;
  return <>
    <Occlusion {...rendering} closeContact={!!(traditionalHalls[room.buildingId] || suiteHalls[room.buildingId])} />
    <color attach="background" args={[evening ? "#343047" : "#e3e3e7"]} />
    <hemisphereLight args={[evening ? "#aaa4de" : "#fff7ee", "#c2a98e", evening ? .68 : 1.22]} />
    <directionalLight key={shadowSize} ref={sun} position={position} color={evening ? "#b5c5ff" : "#ffe5b8"} intensity={inside ? (evening ? .15 : 5.4) : (evening ? .65 : 1.32)}
      castShadow={!low && (!inside || !evening)} shadow-autoUpdate={!inside} shadow-mapSize={[shadowSize, shadowSize]}
      shadow-radius={3} shadow-bias={-.0002} shadow-normalBias={texel * 1.2}
      shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach}
      shadow-camera-near={distance - span} shadow-camera-far={distance + span} />
    {window && pane && light && <>
      {!low && <pointLight position={[light.x, window.bottom + window.height * .57, light.z]} intensity={evening ? .72 : 2.6} color={evening ? "#809aff" : "#fff6e4"} distance={6} decay={1.65} />}
      {inside && <group position={[pane.x + direction.x * .55, window.bottom + window.height / 2, pane.z + direction.z * .55]}
        rotation={[0, Math.atan2(-direction.x, -direction.z), 0]}>
        <Backdrop evening={evening} />
      </group>}
    </>}
    {inside && <mesh position={[b.centerX, room.height + .022, b.centerZ]} castShadow receiveShadow>
      <boxGeometry args={[b.width, .044, b.depth]} />
      <meshStandardMaterial color="#fff6e9" />
    </mesh>}
    <group position={[b.centerX, room.height, b.centerZ]}>
      {inside && <>
      <mesh position={[0, -.025, 0]}><cylinderGeometry args={[.23, .23, .05, 48]} /><meshStandardMaterial color="#746553" metalness={.35} /></mesh>
      <mesh position={[0, -.055, 0]} scale={[.212, .05, .212]}><sphereGeometry args={[1, 48, 16]} /><meshStandardMaterial emissive="#ffd399" emissiveIntensity={evening ? 4 : 1.8} /></mesh>
      </>}
      <pointLight position={[0, -.26, 0]} color={evening ? "#ffbc78" : "#ffdfb9"} intensity={evening ? 3.8 : 1.6} decay={1.55} />
    </group>
  </>;
}

export const eveningWindowView = "/textures/courtyard-evening.webp";

function Backdrop({ evening }: { evening: boolean }) {
  const [photo] = useMaps([evening ? eveningWindowView : "/textures/mckeldin-mall.webp"]);
  const backdrop = useMemo(() => {
    const map = photo.clone();
    map.colorSpace = SRGBColorSpace;
    map.repeat.setScalar(evening ? 5.5 : 4.5);
    map.offset.setScalar((1 - map.repeat.x) / 2);
    map.needsUpdate = true;
    return map;
  }, [photo, evening]);
  useEffect(() => () => backdrop.dispose(), [backdrop]);
  const { height, width } = photo.image as HTMLImageElement;
  return <mesh>
    <planeGeometry args={[12, 12 * height / width]} />
    <meshBasicMaterial map={backdrop} color={evening ? "#dfdded" : "white"} toneMapped={false} />
  </mesh>;
}

const trim = new MeshStandardMaterial({ color: "#655041", roughness: .5, metalness: .22 });
const enamel = new MeshStandardMaterial({ color: "#ebe2d2", roughness: .68 });

export function Casing({ width, height, depth }: { width: number; height: number; depth: number }) {
  return <>
    {[-1, 1].map(side => <mesh key={side} material={trim} castShadow receiveShadow position={[side * (width / 2 + .028), 0, -depth / 2]}>
      <boxGeometry args={[.065, height, depth + .05]} />
    </mesh>)}
    <mesh material={trim} castShadow receiveShadow position={[0, height / 2 + .028, -depth / 2]}><boxGeometry args={[width + .122, .064, depth + .05]} /></mesh>
    <mesh material={trim} position={[0, -height / 2, -depth / 2]}><boxGeometry args={[width, .008, depth + .06]} /></mesh>
  </>;
}

export function Sash({ width, height, depth, fitted }: { width: number; height: number; depth: number; fitted?: boolean }) {
  const count = Math.max(4, Math.round(height * 10));
  return <>
    <mesh material={enamel} position={[0, -height / 2, .055]} castShadow receiveShadow><boxGeometry args={[width + (fitted ? 0 : .13), .04, .21]} /></mesh>
    {[-1, 0, 1].map(side => <mesh key={side} material={trim} position={[side * (width / 2 - .019), 0, 0]} castShadow receiveShadow>
      <boxGeometry args={[.038, height, fitted ? .06 : depth + .026]} />
    </mesh>)}
    <mesh material={trim} castShadow receiveShadow><boxGeometry args={[width, .039, .061]} /></mesh>
    <mesh material={enamel} position={[0, height / 2, .052]} castShadow receiveShadow><boxGeometry args={[width + (fitted ? 0 : .09), .06, .072]} /></mesh>
    {Array.from({ length: count }, (_, i) => <mesh key={i} material={enamel} position={[0, height / 2 - .05 - i * .027, .055]} rotation={[.46, 0, 0]} castShadow receiveShadow>
      <boxGeometry args={[width + (fitted ? 0 : .055), .003, .039]} />
    </mesh>)}
    {[-1, 1].map(side => <mesh key={side} material={trim} position={[side * width * .37, height / 2 - .025 - count * .0135, .073]}>
      <cylinderGeometry args={[.0016, .0016, count * .027 + .03, 6]} />
    </mesh>)}
  </>;
}

export function Hallway({ height, wood, wall }: { height: number; wood: MeshStandardMaterial; wall: MeshStandardMaterial }) {
  return <>
    <mesh position={[0, -.026, -1.5]} receiveShadow>
      <boxGeometry args={[3, .05, 3]} /><meshStandardMaterial color="#695543" roughness={1} />
    </mesh>
    <mesh material={wall} position={[0, height + .025, -1.5]}><boxGeometry args={[3,.05,3]} /></mesh>
    <mesh material={wall} position={[0, height / 2, -3]}><boxGeometry args={[3,height,.05]} /></mesh>
    {[-1,1].map(side => <group key={side} position={[side * 1.12, 0, -1.5]}>
      <mesh material={wall} position={[0,height/2,0]}><boxGeometry args={[.05,height,3]} /></mesh>
      <mesh material={trim} position={[-side*.035,.05,0]}><boxGeometry args={[.025,.1,3]} /></mesh>
      <mesh material={trim} position={[-side*.034,1.115,.68]}><boxGeometry args={[.024,2.23,1.42]} /></mesh>
      {[-1,1].map(leaf => <group key={leaf}>
        <mesh material={wood} position={[-side*.054,1.11,.68 + leaf*.34]}><boxGeometry args={[.036,2.16,.671]} /></mesh>
        <mesh material={trim} position={[-side*.085,.98,.68 + leaf*.062]}><boxGeometry args={[.028,.21,.023]} /></mesh>
      </group>)}
    </group>)}
    <mesh material={wood} position={[0,1,-2.954]}><boxGeometry args={[1,2,.045]} /></mesh>
    <mesh material={trim} position={[.4,1,-2.907]}><boxGeometry args={[.11,.033,.056]} /></mesh>
    <pointLight position={[0,2.15,-1.25]} intensity={1.25} color="#ffd197" distance={3} />
  </>;
}
