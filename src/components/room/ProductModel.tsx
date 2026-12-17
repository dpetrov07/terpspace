import { Suspense, useMemo } from "react";
import { Clone, useGLTF } from "@react-three/drei";
import { Box3, Vector3 } from "three";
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
    {product.model.kind === "procedural" && product.model.base === "fridge" && <>
      <Part position={[0, .5, 0]} size={[1, .98, .93]} color={color} />
      <Part position={[0, .71, .47]} size={[.95, .005, .012]} color={dark} />
      <Part position={[-.36, .79, .485]} size={[.035, .11, .025]} color={trim} />
      <Part position={[-.36, .36, .485]} size={[.035, .13, .025]} color={trim} />
    </>}
    {product.model.kind === "procedural" && product.model.base === "microwave" && <>
      <Part position={[0, .5, 0]} size={[1, .96, .93]} color={color} />
      <Part position={[-.14, .53, .47]} size={[.61, .65, .012]} color={dark} />
      <Part position={[-.14, .53, .48]} size={[.51, .5, .005]} color="#343d44" />
      <Part position={[.3, .54, .47]} size={[.2, .52, .012]} color={trim} />
      <Part position={[.3, .65, .485]} size={[.12, .08, .006]} color={dark} />
    </>}
    {product.model.kind === "procedural" && product.model.base === "cube-shelf" && <>
      {[-.475, 0, .475].map((x) => <Part key={x} position={[x, .5, 0]} size={[.05, 1, 1]} color={color} />)}
      {[.025, .2625, .5, .7375, .975].map((y) => <Part key={y} position={[0, y, 0]} size={[1, .05, 1]} color={color} />)}
    </>}
    {product.model.kind === "procedural" && product.model.base === "cart" && <>
      {[-.42, .42].flatMap((x) => [-.4, .4].map((z) => <Part key={`${x}-${z}`} position={[x, .52, z]} size={[.055, .88, .055]} color={color} />))}
      {[.2, .51, .82].map((y) => <group key={y}>
        <Part position={[0, y, 0]} size={[.9, .035, .85]} color={color} />
        {[-.41, .41].map((x) => <Part key={x} position={[x, y + .055, 0]} size={[.035, .1, .85]} color={color} />)}
        {[-.39, .39].map((z) => <Part key={z} position={[0, y + .055, z]} size={[.85, .1, .035]} color={color} />)}
      </group>)}
      {[-.42, .42].flatMap((x) => [-.4, .4].map((z) => <mesh key={`wheel-${x}-${z}`} position={[x, .035, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.045, .045, .06, 12]} /><meshStandardMaterial color={dark} /></mesh>))}
    </>}
    {product.model.kind === "procedural" && product.model.base === "chair" && <>
      <Part position={[0, .59, 0]} size={[.94, .055, .72]} color={color} />
      <Part position={[0, .81, -.38]} size={[.94, .38, .05]} color={color} />
      {[-.42, .42].flatMap((x) => [-.33, .33].map((z) => <Part key={`${x}-${z}`} position={[x, .3, z]} size={[.055, .58, .055]} color={trim} />))}
    </>}
  </group>;
}

function ImportedProduct({ product }: { product: Product }) {
  if (product.model.kind !== "glb") return null;
  return <ImportedGLB product={product} src={product.model.src} />;
}

function ImportedGLB({ product, src }: { product: Product; src: string }) {
  const { scene } = useGLTF(src);
  const { scale, position } = useMemo(() => {
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const scale = new Vector3(product.dimensions.length / size.x, product.dimensions.height / size.y, product.dimensions.depth / size.z);
    return { scale, position: new Vector3(-center.x * scale.x, -bounds.min.y * scale.y, -center.z * scale.z) };
  }, [scene, product]);
  return <Clone object={scene} scale={scale} position={position} castShadow receiveShadow />;
}

export function ProductModel({ product }: { product: Product }) {
  if (product.model.kind === "procedural") return <ProceduralProduct product={product} />;
  const { length, depth, height } = product.dimensions;
  return <Suspense fallback={<Part position={[0, height / 2, 0]} size={[length, height, depth]} color={product.colorHex} />}><ImportedProduct product={product} /></Suspense>;
}
