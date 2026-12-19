import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { Color, DoubleSide, InstancedMesh, Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import type { FurniturePlacement, Room } from "@/data/room";
import { furniture } from "@/data/furniture";
import { bedLift, supports } from "@/lib/furniture-placement";
import { Bedding } from "./Bedding";

type XYZ = [number, number, number];

function Block({ at, size, color }: { at: XYZ; size: XYZ; color: string }) {
  return <mesh position={at} castShadow receiveShadow>
    <boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.71} />
  </mesh>;
}

function Books({ at }: { at: XYZ }) {
  return <group position={at}>
    {["#7b3e29","#d5964c","#354c55","#f0d797","#ba5536","#485043"].map((color, i) => {
      const height = .192 + .022 * Math.sin(i * 5);
      return <group key={color} position={[i * .031, height/2, 0]}>
        <Block size={[.03,height,.141]} at={[0,0,0]} color={color} />
        <Block size={[.024,.006,.002]} at={[0,height*.29,.071]} color="#f0d7af" />
      </group>;
    })}
  </group>;
}

function Plant({ at, scale = 1 }: { at: XYZ; scale?: number }) {
  const leaf = useMemo(() => {
    const blade = new PlaneGeometry(1,1,6,12);
    const p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), t = p.getY(i) + .5;
      const width = Math.pow(Math.sin(t*Math.PI), .66) * (1.2 - t*.5);
      p.setXYZ(i, u * .087 * width, .135 * Math.sin(t * 2.8) + Math.abs(u)*width*.025, .19*t);
    }
    blade.computeVertexNormals();
    return blade;
  }, []);
  useEffect(() => () => leaf.dispose(), [leaf]);
  const leaves = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = leaves.current!;
    const stem = new Object3D();
    for (let i = 0; i < mesh.count; i++) {
      stem.rotation.set(.5 - (i%5)*.26, i*2.4, 0, "YXZ");
      stem.scale.setScalar(.8 + .22*Math.cos(i*7));
      stem.updateMatrix();
      mesh.setMatrixAt(i, stem.matrix);
      mesh.setColorAt(i, new Color(["#788634","#567132","#9dab42","#345828"][i%4]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }, []);
  return <group position={at} scale={scale}>
    <mesh position={[0,.077,0]} castShadow receiveShadow><cylinderGeometry args={[.092,.067,.154,32]} /><meshStandardMaterial color="#dfb18b" /></mesh>
    <mesh position={[0,.15,0]}><cylinderGeometry args={[.094,.094,.014,32]} /><meshStandardMaterial color="#a67755" /></mesh>
    <instancedMesh ref={leaves} args={[leaf, undefined, 16]} position={[0,.155,0]} receiveShadow castShadow>
      <meshStandardMaterial side={DoubleSide} roughness={.58} />
    </instancedMesh>
  </group>;
}

function Lamp({ evening, side }: { evening: boolean; side: number }) {
  return <group position={[-side*.37, .762, .083]} scale={[-side,1,1]}>
    <mesh position={[0,.012,0]} castShadow><cylinderGeometry args={[.064,.08,.024,32]} /><meshStandardMaterial color="#222024" /></mesh>
    <group rotation={[0, .45, 0]}>
      <mesh position={[.026,.17,0]} rotation={[0,0,-.16]}><cylinderGeometry args={[.009,.009,.33,12]} /><meshStandardMaterial color="#29252a" /></mesh>
      <mesh position={[-.025,.36,0]} rotation={[0,0,1.24]}><cylinderGeometry args={[.008,.008,.17,12]} /><meshStandardMaterial color="#29252a" /></mesh>
      <group position={[-.116,.34,0]} rotation={[0,0,-.42]}>
        <mesh castShadow><cylinderGeometry args={[.039,.096,.108,32,1,true]} /><meshStandardMaterial color="#252328" side={DoubleSide} roughness={.32} metalness={.36} /></mesh>
        <mesh position={[0,-.05,0]}><cylinderGeometry args={[.092,.092,.006,32]} /><meshStandardMaterial emissive="#ffbe63" emissiveIntensity={3} /></mesh>
        <pointLight position={[0,-.124,0]} color="#ffb158" intensity={evening ? .29 : .13} distance={1.4} />
      </group>
    </group>
  </group>;
}

function Desk({ screen, evening, side }: { screen: Texture; evening: boolean; side: number }) {
  return <>
    <Books at={[-.406,1.153,-.14]} />
    <Plant at={[.29,1.423,-.18]} />
    <Lamp evening={evening} side={side} />
    <group position={[-.038,.766,.145]} rotation={[0,.1,0]}>
      <Block at={[0,.004,0]} size={[.34,.012,.225]} color="#908d88" />
      <Block at={[0,.011,-.035]} size={[.305,.003,.112]} color="#262428" />
      <Block at={[0,.011,.064]} size={[.108,.002,.063]} color="#777475" />
      <group position={[0,.004,-.11]} rotation={[-.23,0,0]}>
        <Block at={[0,.104,0]} size={[.34,.208,.01]} color="#242127" />
        <mesh position={[0,.105,.006]}><planeGeometry args={[.323,.188]} /><meshBasicMaterial map={screen} /></mesh>
      </group>
    </group>
    <group position={[side*.35,.762,.17]} rotation={[0,-.14,0]}>
      <Block at={[0,.013,0]} size={[.156,.026,.214]} color="#e9d6ba" />
      <Block at={[0,.028,0]} size={[.16,.005,.218]} color="#485339" />
      <Block at={[.016,.035,.005]} size={[.009,.009,.15]} color="#292528" />
    </group>
  </>;
}

function Print({ picture, at, width, height, tilt = 0 }: { picture: Texture; at: XYZ; width: number; height: number; tilt?: number }) {
  return <group position={at} rotation={[0,0,tilt]}>
    <Block at={[0,0,.011]} size={[width,height,.022]} color="#573621" />
    <Block at={[0,0,.022]} size={[width-.022,height-.022,.002]} color="#f6ecda" />
    <mesh position={[0,0,.024]} receiveShadow><planeGeometry args={[width*.84,height*.84]} /><meshStandardMaterial map={picture} /></mesh>
  </group>;
}

export type Decor = { home: boolean; evening: boolean };

export function DormDecor({ room, items, evening, home, inside }: Decor & { room: Room; items: FurniturePlacement[]; inside: boolean }) {
  const [fabric, art, quad, photo, library] = useTexture(["/textures/weave.svg", "/textures/prints.svg", "/textures/hills.svg", "/textures/sunset.svg", ...(home ? ["/textures/mckeldin.jpg"] : [])]);
  const textures = useMemo(() => {
    const knit = fabric.clone();
    knit.wrapS = knit.wrapT = RepeatWrapping;
    knit.anisotropy = 4;
    const prints = [0,1,3].map(i => {
      const map = art.clone();
      map.repeat.set(.488,.488);
      map.offset.set(.006 + (i%2)*.5, i < 2 ? .506 : .006);
      return map;
    });
    const textures = [knit, ...prints, quad.clone(), photo.clone()];
    if (library) {
      const print = library.clone();
      const { width, height } = library.image as HTMLImageElement;
      print.repeat.x = height / width;
      print.offset.x = (1 - print.repeat.x) / 2;
      textures.push(print);
    }
    for (const texture of textures) {
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
    }
    return textures;
  }, [fabric, art, quad, photo, library]);
  useEffect(() => () => textures.forEach(t => t.dispose()), [textures]);
  const [knit, flowers, sunset, oak, campus, hall, mckeldin] = textures;
  const back = home && room.walls.find(w => w.id === "exterior");
  const sill = (room.openings.find(o => o.kind === "window")?.bottom ?? 0) + .02;
  return <>
    {home && <>
    <mesh position={[0,.007,-.28]} rotation={[-Math.PI/2,0,0]} receiveShadow>
      <planeGeometry args={[.93,4.18]} onUpdate={g => {
        const uv = g.attributes.uv;
        for (let i=0; i<uv.count; i++) uv.setXY(i, (i%2)*3, i < 2 ? 13 : 0);
      }} />
      <meshStandardMaterial color="#ceb398" map={knit} bumpMap={knit} bumpScale={.002} roughness={1} />
    </mesh>
    {[-1,1].flatMap(side => [0,.022].map(inset => <Block key={side+inset} at={[0,.008,-.28+side*(2.02-inset)]} size={[.93,.003,.012]} color="#865c49" />))}
    </>}
    {items.map(item => {
      const definition = furniture[item.furnitureId];
      const model = definition.model;
      if (model !== "bed" && model !== "desk" && model !== "dresser") return null;
      if (items.some(other => supports(item, other))) return null;
      const side = item.id.endsWith("-1") ? -1 : 1;
      return <group key={item.id} position={[item.x,item.elevation ?? 0,item.z]} rotation={[0,item.rotation*Math.PI/180,0]}>
        {model === "bed" && <group rotation={[0,-Math.PI/2,0]}>
          <group position={[0, bedLift(item), 0]}><Bedding knit={knit} side={side} /></group>
          {home && [-.48,.32].map(z => <group key={z} position={[0,0,z]}>
            <Block at={[0,.224,0]} size={[.72,.448,.69]} color={side > 0 ? "#a38464" : "#7e665a"} />
            <Block at={[0,.45,0]} size={[.74,.047,.71]} color="#c5ab8f" />
            <Block at={[-side*.362,.31,0]} size={[.018,.034,.16]} color="#493228" />
          </group>)}
        </group>}
        {model === "desk" && <Desk side={side} screen={side > 0 ? campus : sunset} evening={evening} />}
        {model === "dresser" && <group>
          <Books at={[-.31,.991,-.11]} /><Plant at={[.19,.991,-.083]} scale={1.23} />
        </group>}
      </group>;
    })}
    {back && inside && <>
      <group position={[0,0,back.start.z]}>
        <Plant at={[-.31,sill,.074]} scale={.77} />
        <Books at={[.17,sill,.077]} />
        <Print picture={sunset} at={[-1.1,1.74,0]} width={.66} height={.51} />
        <Print picture={oak} at={[1.135,1.74,0]} width={.51} height={.59} />
        <Print picture={hall} at={[-.647,1.58,0]} width={.155} height={.14} tilt={.092} />
        <Print picture={campus} at={[-.655,1.8,0]} width={.155} height={.16} tilt={-.12} />
      </group>
      <group position={[back.end.x,0,0]} rotation={[0,-Math.PI/2,0]}>
        <Print picture={mckeldin} at={[-1.81,1.88,0]} width={.54} height={.54} />
        <Print picture={flowers} at={[-1.07,1.73,0]} width={.56} height={.73} />
        <Print picture={hall} at={[-2.42,1.49,0]} width={.27} height={.215} tilt={.07} />
      </group>
      <group position={[back.start.x,0,0]} rotation={[0,Math.PI/2,0]}>
        <Print picture={campus} at={[1.74,1.73,0]} width={.72} height={.54} />
        <Print picture={flowers} at={[.91,1.66,0]} width={.32} height={.41} />
      </group>
    </>}
  </>;
}
