import { furniture, type FurnitureId } from "@/data/furniture";
import { isProductId, products } from "@/data/products";

function missingImage(event: React.SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true;
}

export function FurnitureThumbnail({ id }: { id: FurnitureId }) {
  if (isProductId(id)) return <img onError={missingImage} src={products[id].thumbnail} loading="lazy" alt="" />;
  const { category, model } = furniture[id];
  if (id === "poster" || id === "print") return <img onError={missingImage} src={id === "print" ? "/textures/hills.svg" : "/textures/sunset.svg"} alt="" />;
  if (category === "bedding" || id === "mirror" || id === "mat") {
    const mirror = id === "mirror";
    return <svg viewBox="0 0 96 76" aria-hidden="true">
      <rect x={mirror ? 34 : 10} y={mirror ? 5 : 14} width={mirror ? 28 : 76} height={mirror ? 66 : 48} rx="5"
        fill={mirror ? "#cadddf" : id === "sheet" ? "#ebe3da" : id === "comforter" ? "#859879" : "#ac7259"} stroke="#756962" strokeWidth="2" />
      {mirror ? <path d="M41 40l13-18m-9 24 10-14" stroke="white" strokeWidth="3" /> :
        <path d="M12 24h72M12 52h72M29 15v46M48 15v46M67 15v46" stroke="#fff9" />}
    </svg>;
  }
  if (model === "chair") return <img onError={missingImage} src={`/university-models/${model}.png`} alt="" />;
  const bunk = category === "bunk-bed";
  const lifted = id.endsWith("adjustable-bed");
  return (
    <svg viewBox="0 0 96 76" aria-hidden="true" fill="#dca766" stroke="#91613d" strokeLinejoin="round">
      {category === "dresser" ? <>
        <path d="M20 13 39 6l37 5-18 8Z" fill="#f3cf96" />
        <path d="M58 19 76 11v51l-18 9Z" fill="#b97e43" />
        {[0, 13, 26, 39].map(y => <g key={y} transform={`translate(0 ${y})`}>
          <path d="M20 13 58 19v13l-38-6Z" /><path d="m35 21 9 1" strokeWidth="2" />
        </g>)}
      </> : category === "desk" ? <>
        <path d="M12 29v30l6 2V32l57 8v28l9-6V30Z" fill="#ab713d" />
        <path d="M12 29 33 17l51 8v8L64 45 12 37Z" />
        <path d="M12 29 33 17l51 8-20 12Z" fill="#f3cf96" />
        <path d="M64 37v34l20-12V25Z" /><path d="M31 18V5l53 8v12Z" />
      </> : <>
        <path d={bunk ? "M54 38V4l34 6v38" : "M54 38V16l34 6v26"} fill="none" strokeWidth="4" />
        {(bunk ? [0, 24] : [lifted ? 10 : 22]).map(y => <g key={y} transform={`translate(0 ${y})`}>
          <path d="M9 30 54 7l34 6v10L43 47 9 40Z" />
          <path d="M9 30 54 7l34 6v6L43 43 9 36Z" fill="#fff9ef" stroke="#c9bdad" />
          <path d="m9 30 34 7 45-24" fill="none" stroke="#c9bdad" />
        </g>)}
        <path d={bunk ? "M9 66V25m34 48V32M9 46l34 7" : "M9 66V36m34 37V43M9 51l34 7"} fill="none" strokeWidth="4" />
      </>}
    </svg>
  );
}
