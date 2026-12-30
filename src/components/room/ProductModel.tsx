import { BufferAttribute, type BufferGeometry, Mesh, type MeshStandardMaterial } from "three";
import { Component, Suspense, useContext, useEffect, useMemo, type ReactNode } from "react";
import { Clone, useGLTF } from "@react-three/drei";
import { Graphics } from "./graphics";
import { shelfGrid } from "@/data/furniture";
import { inches } from "@/data/units";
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

class ModelBoundary extends Component<{ children: ReactNode; fallback: ReactNode; src: string }> {
  static contextType = Graphics;
  declare context: React.ContextType<typeof Graphics>;
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.fail(); }
  fail = () => {
    useGLTF.clear(this.props.src);
    this.context.modelFailed?.();
    this.setState({ failed: true });
  };
  render() {
    if (this.state.failed) return this.props.fallback;
    return <Suspense fallback={<PendingModel fail={this.fail}>{this.props.fallback}</PendingModel>}>
      {this.props.children}
    </Suspense>;
  }
}

function PendingModel({ fail, children }: { fail: () => void; children: ReactNode }) {
  useEffect(() => {
    const timeout = setTimeout(fail, 15000);
    return () => clearTimeout(timeout);
  }, [fail]);
  return children;
}

// Bake the recessed grip shadow once per shared dresser mesh. Dimensions follow umd.py.
function shadeDrawerPulls(geometry: BufferGeometry) {
  if (geometry.hasAttribute("color")) return;
  const { position, normal } = geometry.attributes;
  const tint = new BufferAttribute(new Float32Array(position.count * 3).fill(1), 3);
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i) / inches(1);
    const y = position.getY(i) / inches(1);
    if (Math.abs(position.getX(i)) > inches(14.1) || z < 10.8 || y > 38) continue;
    const recessed = z < 11.5;
    const lip = Math.abs(normal.getY(i)) > .65;
    const value = recessed ? .24 : lip ? .53 : 1;
    tint.setXYZ(i, value, value, value);
  }
  geometry.setAttribute("color", tint);
}

// Clones share the loader's geometry and materials. Release them after the last
// instance leaves, allowing a quick room or camera switch to reuse the model.
const users = new Map<string, number>();

function ImportedGLB({ src, lift, oak, color }: { color?: string; src: string; lift: number; oak?: MeshStandardMaterial }) {
  const { scene } = useGLTF(src, false);
  useEffect(() => {
    users.set(src, (users.get(src) ?? 0) + 1);
    return () => {
      users.set(src, users.get(src)! - 1);
      if (users.get(src)) return;
      setTimeout(() => {
        if (users.get(src) !== 0) return;
        users.delete(src);
        useGLTF.clear(src);
        scene.traverse(node => {
          if (!(node instanceof Mesh)) return;
          node.geometry.dispose();
          node.material.map?.dispose();
          node.material.dispose();
        });
      }, 30000);
    };
  }, [src, scene]);
  const model = useMemo(() => {
    if (!lift && !oak && !color) return scene;
    const copy = scene.clone();
    copy.traverse(node => {
      if (color && node instanceof Mesh) {
        node.material = node.material.clone();
        node.material.vertexColors = false;
        node.material.color.set(color);
      }
      if (node.name.startsWith("lift-")) node.position.y += lift;
      if (oak && node instanceof Mesh && node.name.endsWith("oak")) {
        if (oak.vertexColors) shadeDrawerPulls(node.geometry);
        node.material = oak;
      }
    });
    return copy;
  }, [scene, lift, oak, color]);
  useEffect(() => () => {
    if (color) model.traverse(node => { if (node instanceof Mesh) node.material.dispose(); });
  }, [color, model]);
  return <Clone object={model} castShadow receiveShadow dispose={null} />;
}

export function FurnitureAsset({ src, lift = 0, oak, fallback, scale, color }: { color?: string; src: string; scale?: [number, number, number]; lift?: number; oak?: MeshStandardMaterial; fallback: ReactNode }) {
  const { tour, attempt } = useContext(Graphics);
  const model = <group scale={scale}><ImportedGLB color={color} oak={oak} src={src} lift={lift} /></group>;
  if (tour) return model;
  return <ModelBoundary key={src + attempt} src={src} fallback={fallback}>{model}</ModelBoundary>;
}

function CubeShelf({ product }: { product: Product }) {
  const { length, height, depth } = product.dimensions;
  const { side, bottom, pitch, divider, columns, rows } = shelfGrid(length, height);
  const color = product.colorHex;
  return <>
    {Array.from({ length: columns + 1 }, (_, i) => {
      const edge = i === 0 || i === columns;
      const x = edge ? Math.sign(i - .5) * (length - side) / 2 : (i - columns / 2) * pitch;
      return <Part key={i} position={[x,height / 2,0]} size={[edge ? side : divider,height,depth]} color={color} />;
    })}
    {Array.from({ length: rows + 1 }, (_, i) => {
      const edge = i === 0 || i === rows;
      const y = edge ? i === 0 ? bottom / 2 : height - bottom / 2 : bottom + i * pitch - divider / 2;
      return <Part key={i} position={[0,y,0]} size={[length - side * 2,edge ? bottom : divider,depth - .001]} color={color} />;
    })}
  </>;
}

export function ProductModel({ product, color }: { product: Product; color?: string }) {
  if (product.model.base === "cube-shelf") return <CubeShelf product={product} />;
  const fallback = <ProceduralProduct product={product} />;
  if (product.model.kind === "procedural") return fallback;
  return <FurnitureAsset color={color} src={product.model.src} scale={product.model.scale} fallback={fallback} />;
}
