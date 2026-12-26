import { useContext, useMemo } from "react";
import { Graphics } from "./graphics";
import { DoubleSide, PlaneGeometry, SphereGeometry, type Texture } from "three";

const { cos, sin, abs, max, sign, pow } = Math;

// Bend a continuous sheet over the mattress edges and gather the hanging fabric.
function Cover({ knit, throwLayer, color, side }: { knit: Texture; throwLayer?: boolean; color: string; side: number }) {
  const { tier } = useContext(Graphics);
  const high = tier === "High";
  const geometry = useMemo(() => {
    const sheet = new PlaneGeometry(throwLayer ? .46 : 2.31, 1.52, high ? (throwLayer ? 32 : 96) : (throwLayer ? 16 : 48), high ? 80 : 40);
    const { position, uv } = sheet.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) + (throwLayer ? .65 : .155);
      const v = position.getY(i);
      const fold = sin(26*u + 4*v + side) + .43 * cos(53*u - 9*v) + .3 * sin(73*v + 9*u);
      const dropX = max(0, u - .975), dropZ = max(0, abs(v) - .418);
      const radius = throwLayer ? .112 : .08;
      const curve = (d: number) => radius * sin(Math.min(d / radius, Math.PI/2));
      const drop = (d: number) => radius * (1 - cos(Math.min(d / radius, Math.PI/2))) + max(0, d - radius * Math.PI/2);
      const x = u - dropX + curve(dropX) + dropX * .05 * sin(38*v + u) + (throwLayer ? .035 * sin(7*v) : 0);
      const z = v + sign(v) * (curve(dropZ) - dropZ + dropZ * .045 * fold);
      const stitch = throwLayer ? 0 : .012 * pow(abs(cos(19*u) * cos(18*v)), .45);
      const y = .982 + (throwLayer ? .05 : 0) + .013 * fold + stitch - Math.hypot(drop(dropX), drop(dropZ));
      position.setXYZ(i, x, y, z);
      uv.setXY(i, 2.35 * u, 2.35 * v);
    }
    sheet.computeVertexNormals();
    return sheet;
  }, [throwLayer, side, high]);
  return <mesh geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial color={color} map={throwLayer ? knit : null} bumpMap={knit} bumpScale={throwLayer ? .0016 : .0006} roughness={.94} side={DoubleSide} />
  </mesh>;
}

function Pillow({ knit, color, accent = false }: { knit: Texture; color: string; accent?: boolean }) {
  const high = useContext(Graphics).tier === "High";
  const puff = useMemo(() => {
    const shape = new SphereGeometry(1, high ? 48 : 24, high ? 32 : 16);
    const p = shape.attributes.position;
    const soften = (n: number) => sign(n) * pow(abs(n), .52);
    for (let i = 0; i < p.count; i++) {
      const x = soften(p.getX(i)), y = soften(p.getY(i)), z = soften(p.getZ(i));
      const crease = .09 * sin(24*z + 5*y) * y**6 + .05 * cos(19*y - 2*z) * z**6;
      p.setXYZ(i, x * (.12 - .025*z*z + crease), y * (.235 - .022*z*z), z * (.398 - .024*y*y));
    }
    shape.computeVertexNormals();
    return shape;
  }, [high]);
  return <mesh geometry={puff} scale={accent ? [.8,.75,.65] : 1} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={1} map={accent ? knit : null} bumpMap={knit} bumpScale={.0008} />
  </mesh>;
}

export function Bedding({ knit, side }: { knit: Texture; side: number }) {
  const right = side > 0;
  return <group rotation={[0, -Math.PI/2, 0]}>
    <Cover knit={knit} side={side} color={right ? "#979464" : "#b75c4b"} />
    <Cover knit={knit} side={side} throwLayer color={right ? "#75809a" : "#efc3a3"} />
    <group position={[-.828, 1.119, 0]} rotation={[.05 * side, 0, .31]}><Pillow knit={knit} color="#f8e7d2" /></group>
    <group position={[-.625, 1.08, -.075 * side]} rotation={[-.07, .09 * side, .58]}><Pillow knit={knit} color={right ? "#d9b575" : "#ecb9a4"} /></group>
    <group position={[-.43, 1.088, .104 * side]} rotation={[.15, -.22 * side, .32]}><Pillow knit={knit} accent color={right ? "#fff9ee" : "#b16a53"} /></group>
  </group>;
}
