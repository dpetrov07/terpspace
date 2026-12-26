import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useMaps } from "./maps";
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
    <Books at={[side > 0 ? -.406 : .04,1.153,-.14]} />
    {side > 0 ? <Plant at={[.29,1.423,-.18]} /> : <group position={[-.26,1.423,-.16]} rotation={[0,-.13,0]}>
      <Block at={[0,.066,0]} size={[.2,.132,.11]} color="#315367" />
      <Block at={[0,.101,.057]} size={[.18,.026,.004]} color="#202426" />
      <mesh position={[.058,.055,.058]}><circleGeometry args={[.024,24]} /><meshStandardMaterial color="#111820" /></mesh>
      <Block at={[-.055,.058,.057]} size={[.062,.021,.003]} color="#d7b37b" />
    </group>}
    <Lamp evening={evening} side={side} />
    <group position={[-.038,.766,.145]} rotation={[0,.1,0]}>
      <Block at={[0,.004,0]} size={[.34,.012,.225]} color="#908d88" />
      <Block at={[0,.011,-.035]} size={[.305,.003,.112]} color="#262428" />
      <Block at={[0,.011,.064]} size={[.108,.002,.063]} color="#777475" />
      <group position={[0,.004,-.11]} rotation={[-.23,0,0]}>
        <Block at={[0,.104,0]} size={[.34,.208,.01]} color="#242127" />
        <mesh position={[0,.105,.006]}><planeGeometry args={[.323,.188]} /><meshBasicMaterial map={screen} color={evening ? "#c9c9ca" : "white"} toneMapped={false} /></mesh>
      </group>
    </group>
    <group position={[side*.35,.762,.17]} rotation={[0,-.14,0]}>
      <Block at={[0,.013,0]} size={[.156,.026,.214]} color="#e9d6ba" />
      <Block at={[0,.028,0]} size={[.16,.005,.218]} color={side > 0 ? "#485339" : "#732e2c"} />
      <Block at={[.016,.035,.005]} size={[.009,.009,.15]} color="#292528" />
    </group>
    {side > 0 ? <group position={[.26,.766,-.23]}>
      <mesh position={[0,.054,0]} castShadow>
        <cylinderGeometry args={[.041,.034,.105,24,1,true]} /><meshStandardMaterial color="#c5d1c2" side={DoubleSide} roughness={.35} />
      </mesh>
      <mesh position={[0,.077,0]}><cylinderGeometry args={[.039,.039,.001,24]} /><meshStandardMaterial color="#433021" /></mesh>
      <mesh position={[.042,.05,0]} rotation={[0,0,.15]}><torusGeometry args={[.025,.006,8,20]} /><meshStandardMaterial color="#c5d1c2" /></mesh>
    </group> : <group position={[-.22,.765,-.22]} rotation={[0,.17,0]}>
      <Block at={[0,.002,0]} size={[.144,.004,.097]} color="#e9d5a7" />
      <Block at={[-.024,.005,.015]} size={[.14,.003,.093]} color="#e1e1d7" />
      <Block at={[-.06,.009,.013]} size={[.009,.008,.106]} color="#263c67" />
    </group>}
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

export function DormDecor({ room, items, evening, home, inside, weave }: Decor & { weave: Texture; room: Room; items: FurniturePlacement[]; inside: boolean }) {
  const images = useMaps([
    "/textures/study-notes.webp", "/textures/mckeldin-mall.webp",
    ...(home ? ["/textures/after-hours.webp", "/textures/mckeldin.jpg", "/textures/maryland-flag.svg",
      "/textures/black-eyed-susan.webp", "/textures/chesapeake-chart.webp"] : []),
  ]);
  const textures = useMemo(() => {
    const maps = [weave, ...images].map(image => {
      const texture = image.clone();
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
      return texture;
    });
    const [knit, , scenic, , library] = maps;
    knit.wrapS = knit.wrapT = RepeatWrapping;
    knit.anisotropy = 4;
    const scenicImage = scenic.image as HTMLImageElement;
    scenic.repeat.y = (scenicImage.width / scenicImage.height) / (.323 / .188);
    scenic.offset.y = (1 - scenic.repeat.y) / 2;
    if (library) {
      const libraryImage = library.image as HTMLImageElement;
      library.repeat.x = libraryImage.height / libraryImage.width;
      library.offset.x = (1 - library.repeat.x) / 2;
    }
    return maps;
  }, [images, weave]);
  useEffect(() => () => textures.forEach(t => t.dispose()), [textures]);
  const [knit, study, scenic, radio, library, flag, botanical, chart] = textures;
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
      if ("buildingId" in definition && definition.buildingId === "traditional") return null;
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
        {model === "desk" && <Desk side={side} screen={side > 0 ? study : scenic} evening={evening} />}
        {model === "dresser" && <group>
          <Books at={[-.31,.991,-.11]} /><Plant at={[.19,.991,-.083]} scale={1.23} />
        </group>}
      </group>;
    })}
    {back && inside && <>
      <group position={[0,0,back.start.z]}>
        <Plant at={[-.31,sill,.074]} scale={.77} />
        <Books at={[.17,sill,.077]} />
        <Print picture={radio} at={[-1.08,1.77,0]} width={.57} height={.71} tilt={.025} />
        <Print picture={botanical} at={[1.065,1.72,0]} width={.46} height={.585} />
      </group>
      <group position={[back.end.x,0,0]} rotation={[0,-Math.PI/2,0]}>
        <Print picture={library} at={[-1.81,1.88,0]} width={.54} height={.54} />
        <mesh position={[-.97,1.85,.027]} receiveShadow><planeGeometry args={[.78,.52]} /><meshStandardMaterial map={flag} roughness={.95} /></mesh>
      </group>
      <group position={[back.start.x,0,0]} rotation={[0,Math.PI/2,0]}>
        <Print picture={chart} at={[1.81,1.78,0]} width={.71} height={.59} tilt={-.027} />
        <group position={[1.10,1.65,.014]}>
          <Block at={[0,0,0]} size={[.32,.25,.027]} color="#9c6d48" />
          <group position={[-.069,.027,.016]} rotation={[0,0,.13]}>
            <Block at={[0,0,0]} size={[.125,.151,.003]} color="#f1dfb7" />
            <Block at={[0,.06,.004]} size={[.013,.011,.007]} color="#a83e3f" />
            {[.027,.005,-.017,-.040].map((y, index) =>
              <Block key={y} at={[-index*.004,y,.002]} size={[.079-index*.008,.003,.001]} color="#82766b" />)}
          </group>
          <group position={[.070,-.009,.018]} rotation={[0,0,-.14]}>
            <Block at={[0,0,0]} size={[.096,.145,.003]} color="#c3cbe0" />
            <Block at={[0,.055,.004]} size={[.011,.011,.007]} color="#cf9d41" />
            <Block at={[0,.025,.003]} size={[.080,.009,.002]} color="#43516e" />
            <Block at={[0,-.042,.003]} size={[.080,.014,.002]} color="#f1f0df" />
          </group>
        </group>
      </group>
    </>}
  </>;
}
