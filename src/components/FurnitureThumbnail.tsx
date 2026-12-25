import { furniture, type FurnitureId } from "@/data/furniture";
import { isProductId, products } from "@/data/products";

function missingImage(event: React.SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true;
}

export function FurnitureThumbnail({ id }: { id: FurnitureId }) {
  if (isProductId(id)) return <img onError={missingImage} src={products[id].thumbnail} loading="lazy" alt="" />;
  const { category, model } = furniture[id];
  if (model === "chair" && ["traditional", "suite"].includes(furniture[id].buildingId)) return (
    <svg viewBox="0 0 96 76" aria-hidden="true" stroke="#bb864d" strokeWidth="4">
      <path d="M33 72 40 38 31 9M65 72 59 39 65 9M35 48H62" fill="none" />
      <rect x="31" y="6" width="34" height="25" rx="5" fill="#595859" />
      <rect x="26" y="36" width="43" height="8" rx="3" fill="#4a4948" />
    </svg>
  );
  if (model === "chair") return <img onError={missingImage} src={`/university-models/${model}.png`} alt="" />;
  return (
    <svg viewBox="0 0 96 76" aria-hidden="true" fill="#dca766" stroke="#91613d" strokeLinejoin="round">
      {category === "dresser" ? <>
        <path d="M20 13 39 6l37 5-18 8Z" fill="#f3cf96" />
        <path d="M58 19 76 11v51l-18 9Z" fill="#b97e43" />
        {(furniture[id].buildingId === "suite" ? [0, 17, 34] : furniture[id].buildingId === "traditional" ? [0, 10, 20, 30, 40] : [0, 13, 26, 39]).map(y => <g key={y} transform={`translate(0 ${y})`}>
          <path d="M20 13 58 19v13l-38-6Z" /><path d="m35 21 9 1" strokeWidth="2" />
        </g>)}
      </> : category === "desk" ? <>
        <path d="M12 29v30l6 2V32l57 8v28l9-6V30Z" fill="#ab713d" />
        <path d="M12 29 33 17l51 8v8L64 45 12 37Z" />
        <path d="M12 29 33 17l51 8-20 12Z" fill="#f3cf96" />
        <path d="M64 37v34l20-12V25Z" /><path d="M31 18V5l53 8v12Z" />
      </> : <>
        <path d="M54 38V16l34 6v26" fill="none" strokeWidth="4" />
        <g transform="translate(0 10)">
          <path d="M9 30 54 7l34 6v10L43 47 9 40Z" />
          <path d="M9 30 54 7l34 6v6L43 43 9 36Z" fill="#fff9ef" stroke="#c9bdad" />
          <path d="m9 30 34 7 45-24" fill="none" stroke="#c9bdad" />
        </g>
        <path d="M9 66V36m34 37V43M9 51l34 7" fill="none" strokeWidth="4" />
      </>}
    </svg>
  );
}
