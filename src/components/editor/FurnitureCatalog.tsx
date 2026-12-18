import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { accessories, furniture, type FurnitureId } from "@/data/furniture";
import { Icon } from "../PlanHeader";
import { FurnitureThumbnail } from "../FurnitureThumbnail";
import { products, type ProductId, type ProductCategory } from "@/data/products";

const productIds = Object.keys(products) as ProductId[];
const retailers = [...new Set(productIds.map(id => products[id].retailer))];
const categories: Record<ProductCategory, string> = {
  "mini-fridge": "Appliances", microwave: "Appliances", shelving: "Storage", cart: "Storage", seating: "Seating", lamp: "Lighting", storage: "Storage",
  appliance: "Appliances", drawers: "Storage", underbed: "Storage", pillow: "Bedding", topper: "Bedding", decor: "Decor", rug: "Decor",
  bedding: "Bedding", nightstand: "Nightstands", "monitor-stand": "Desk accessories", "desk-accessory": "Desk accessories",
  bin: "Decor", "tower-fan": "Appliances", hamper: "Storage", blanket: "Bedding",
};
const university = "University Furniture";
const filters = ["All", university, ...new Set(Object.values(categories))];
const drawerQuery = "(max-width: 1320px)";

type Props = {
  open: boolean;
  setOpen: (open: boolean) => void;
  available: FurnitureId[];
  add: (id: FurnitureId, pointer?: number) => void;
};

export function FurnitureCatalog({ open, setOpen, available, add }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [retailer, setRetailer] = useState("All");
  const [shop, setShop] = useState(false);

  useLayoutEffect(() => {
    const media = window.matchMedia(drawerQuery);
    const sync = () => setDrawer(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    const dialog = panel.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open, drawer]);

  useLayoutEffect(() => {
    results.current?.scrollTo(0, 0);
    panel.current?.scrollTo(0, 0);
  }, [search, category, retailer, shop]);

  const press = useRef<PointerEvent<HTMLElement> | null>(null);
  function cardDrag(id: FurnitureId) {
    return {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest(".product-actions")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = e;
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const start = press.current;
        if (start?.pointerId !== e.pointerId || !e.buttons || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 6) return;
        press.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
        addItem(id, e.pointerId);
      },
      onLostPointerCapture() { press.current = null; },
    };
  }

  function addItem(id: FurnitureId, pointer?: number) {
    add(id, pointer);
    if (drawer) setOpen(false);
  }

  const query = search.trim().toLowerCase();
  const supplied = !shop && retailer === "All" && (category === "All" || category === university)
    ? available.filter(id => furniture[id].name.toLowerCase().includes(query)) : [];
  const extras = (Object.keys(accessories) as (keyof typeof accessories)[]).filter(id => {
    const item = accessories[id];
    return !shop && retailer === "All" && (category === "All" || category === (item.category === "bedding" ? "Bedding" : "Decor"))
      && item.name.toLowerCase().includes(query);
  });
  const matches = productIds.filter(id => {
    const product = products[id];
    const group = categories[product.category];
    return (category === "All" || category === group) && (retailer === "All" || retailer === product.retailer) &&
      `${product.name} ${product.retailer} ${product.category.replace("-", " ")} ${group} ${product.color}`.toLowerCase().includes(query);
  });

  if (!open) return null;
  const content = (
    <>
      <div className="catalog-heading">
        <button aria-pressed={!shop} onClick={() => { setShop(false); setCategory("All"); setRetailer("All"); }}>＋ Add Furniture</button>
        <button aria-pressed={shop} onClick={() => { setShop(true); setCategory("All"); }}>
          <Icon name="shop" />
          Shop Furniture
        </button>
        <button aria-label="Close furniture catalog" title="Close catalog" onClick={() => setOpen(false)}>×</button>
      </div>
      <div className="catalog-tools">
        <label className="catalog-search"><Icon name="search" />
          <input type="search" aria-label="Search furniture" placeholder="Search furniture, e.g. “mini fridge”, “KALLAX”" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <div className="catalog-filters" role="group" aria-label="Category">
          {filters.map(label => (label !== university || !shop) && (
            <button key={label} aria-pressed={category === label} onClick={() => {
              setCategory(label);
              if (label === university) setRetailer("All");
            }}>{label}</button>
          ))}
        </div>
        <div className="catalog-filters" role="group" aria-label="Retailer">
          <strong>Retailer</strong>
          {["All", ...retailers].map(label => (
            <button key={label} aria-pressed={retailer === label} onClick={() => {
              setRetailer(label);
              if (category === university) setCategory("All");
            }}>{label}</button>
          ))}
        </div>
      </div>
      <div className="catalog-results" ref={results}>
        {supplied.length > 0 && <details key="university" open>
          <summary><Icon name="bed" />University Furniture <small>UMD</small></summary>
          <p>Click to place or drag into the room.</p>
          <div className="university-grid">
            {supplied.map(id => (
              <button key={id} {...cardDrag(id)} onClick={() => addItem(id)} aria-label={`Add ${furniture[id].name} to room`}>
                <FurnitureThumbnail id={id} />
                {furniture[id].name.replace(" · PDF configuration", "")}
              </button>
            ))}
          </div>
        </details>}
        {extras.length > 0 && <details open>
          <summary>Bedding and decor</summary>
          <div className="university-grid">
            {extras.map(id => <button key={id} {...cardDrag(id)} onClick={() => addItem(id)}>
              <FurnitureThumbnail id={id} />{accessories[id].name}
            </button>)}
          </div>
        </details>}
        {matches.length > 0 && <details key="products" open>
          <summary><Icon name="shop" />Purchasable Products <small>Buy online</small></summary>
          <p>Approximate models and estimated prices. Check the retailer before buying.</p>
          <div className="product-list">
            {matches.map(id => {
              const product = products[id];
              const d = product.dimensionsInches;
              return <article className="product-card" key={id} {...cardDrag(id)}>
                <FurnitureThumbnail id={id} />
                <div className="product-card-main">
                  <strong>{product.name}</strong>
                  <span>{product.retailer} · {product.color}</span>
                  {product.regularPriceUsd != null && <strong className="product-price">${product.regularPriceUsd.toFixed(2)}</strong>}
                  <small>{d.length}″ W × {d.depth}″ D × {d.height}″ H</small>
                  {product.sizeNote && <small>{product.sizeNote}</small>}
                </div>
                <div className="product-actions">
                  <button onClick={() => addItem(id)}>＋ Add to Room</button>
                  <a href={product.affiliateUrl ?? product.productUrl} target="_blank" rel="noopener noreferrer">View Product ↗</a>
                </div>
              </article>;
            })}
          </div>
        </details>}
        {!supplied.length && !extras.length && !matches.length && <p>No matching furniture. Try another search or filter.</p>}
      </div>
    </>
  );

  if (drawer) return (
    <dialog id="furniture-catalog" className="furniture-catalog" ref={panel} aria-label="Furniture catalog"
      onCancel={() => setOpen(false)}
      onClick={event => { if (event.target === panel.current && event.clientX < event.currentTarget.getBoundingClientRect().left) setOpen(false); }}>
      {content}
    </dialog>
  );

  return (
    <aside id="furniture-catalog" className="furniture-catalog" aria-label="Furniture catalog"
      onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
      {content}
    </aside>
  );
}
