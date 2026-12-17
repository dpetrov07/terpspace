import { Component, Suspense, useMemo, type ReactNode } from "react";
import { Clone, useGLTF } from "@react-three/drei";
import type { Product } from "@/data/products";

function Part({ position, size, color }: { position: [number, number, number]; size: [number, number, number]; color: string }) {
  return <mesh castShadow receiveShadow position={position}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.72} metalness={0.08} /></mesh>;
}

function ProceduralProduct({ product }: { product: Product }) {
  const { length, depth, height } = product.dimensions;
  const color = product.colorHex;
  const dark = "#171c21";
  const trim = product.color === "Black" ? "#666d70" : "#858c8e";
  return <group scale={[length, height, depth]}>
    {product.model.base === "box" && <Part position={[0, .5, 0]} size={[1, 1, 1]} color={color} />}
    {product.model.base === "fridge" && <>
      <Part position={[0, .5, 0]} size={[1, 1, .93]} color={color} />
      <Part position={[0, .71, .47]} size={[.95, .005, .012]} color={dark} />
      <Part position={[-.36, .79, .485]} size={[.035, .11, .025]} color={trim} />
      <Part position={[-.36, .36, .485]} size={[.035, .13, .025]} color={trim} />
    </>}
    {product.model.base === "microwave" && <>
      <Part position={[0, .5, 0]} size={[1, 1, .93]} color={color} />
      <Part position={[-.14, .53, .47]} size={[.61, .65, .012]} color={dark} />
      <Part position={[-.14, .53, .48]} size={[.51, .5, .005]} color="#343d44" />
      <Part position={[.3, .54, .47]} size={[.2, .52, .012]} color={trim} />
      <Part position={[.3, .65, .485]} size={[.12, .08, .006]} color={dark} />
    </>}
    {product.model.base === "cube-shelf" && <>
      {[-.475, 0, .475].map((x) => <Part key={x} position={[x, .5, 0]} size={[.05, 1, 1]} color={color} />)}
      {[.025, .2625, .5, .7375, .975].map((y) => <Part key={y} position={[0, y, 0]} size={[1, .05, 1]} color={color} />)}
    </>}
    {product.model.base === "cart" && <>
      {[-.42, .42].flatMap((x) => [-.4, .4].map((z) => <Part key={`${x}-${z}`} position={[x, .52, z]} size={[.055, .88, .055]} color={color} />))}
      {[.2, .51, .82].map((y) => <group key={y}>
        <Part position={[0, y, 0]} size={[.9, .035, .85]} color={color} />
        {[-.41, .41].map((x) => <Part key={x} position={[x, y + .055, 0]} size={[.035, .1, .85]} color={color} />)}
        {[-.39, .39].map((z) => <Part key={z} position={[0, y + .055, z]} size={[.85, .1, .035]} color={color} />)}
      </group>)}
      {[-.42, .42].flatMap((x) => [-.4, .4].map((z) => <mesh key={`wheel-${x}-${z}`} position={[x, .035, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.045, .045, .06, 12]} /><meshStandardMaterial color={dark} /></mesh>))}
    </>}
    {product.model.base === "chair" && <>
      <Part position={[0, .59, 0]} size={[.94, .055, .72]} color={color} />
      <Part position={[0, .81, -.38]} size={[.94, .38, .05]} color={color} />
      {[-.42, .42].flatMap((x) => [-.33, .33].map((z) => <Part key={`${x}-${z}`} position={[x, .3, z]} size={[.055, .58, .055]} color={trim} />))}
    </>}
  </group>;
}

class ModelBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function ImportedGLB({ src, lift }: { src: string; lift: number }) {
  const { scene } = useGLTF(src, false);
  const model = useMemo(() => {
    if (!lift) return scene;
    const copy = scene.clone();
    copy.traverse(node => { if (node.name.startsWith("lift-")) node.position.y += lift; });
    return copy;
  }, [scene, lift]);
  return <Clone object={model} castShadow receiveShadow dispose={null} />;
}

export function FurnitureAsset({ src, lift = 0, fallback }: { src: string; lift?: number; fallback: ReactNode }) {
  return <ModelBoundary key={src} fallback={fallback}>
    <Suspense fallback={fallback}><ImportedGLB src={src} lift={lift} /></Suspense>
  </ModelBoundary>;
}

export function ProductModel({ product }: { product: Product }) {
  const fallback = <ProceduralProduct product={product} />;
  if (product.model.kind === "procedural") return fallback;
  return <FurnitureAsset src={product.model.src} fallback={fallback} />;
}
