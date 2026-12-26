import { track } from "@/lib/analytics";
import { useEffect, useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Room } from "@/data/room";
import { recommendFurniture } from "@/lib/furniture-recommendations";
import { Icon } from "../PlanHeader";
import { FurnitureThumbnail } from "../FurnitureThumbnail";
import { ShoppingList } from "./ShoppingList";
import { products, type ProductId, type ProductCategory } from "@/data/products";

const productIds = Object.keys(products) as ProductId[];
const retailers = [...new Set(productIds.map(id => products[id].retailer))].sort();
const categories: Record<ProductCategory, string> = {
  nightstand: "Nightstands", underbed: "Under-bed storage", storage: "Storage containers",
  shelving: "Shelving", table: "Tables", drawers: "Drawer units and carts", cart: "Drawer units and carts", rug: "Rugs",
  seating: "Seating", lamp: "Lighting", bedding: "Bedding", pillow: "Bedding", topper: "Bedding", blanket: "Bedding",
  decor: "Decor", bin: "Decor", hamper: "Storage containers", "monitor-stand": "Desk accessories", "desk-accessory": "Desk accessories",
  "mini-fridge": "Appliances", microwave: "Appliances", appliance: "Appliances", "tower-fan": "Appliances",
};
const recommended = "Recommended";
const allFurniture = "All furniture";
const views = [recommended, allFurniture, ...[...new Set(Object.values(categories))].sort()];
const desktopPageSize = 20;
const sheetPageSize = 8;
const drawerQuery = "(max-width: 1320px)";

function searchable(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[-\s]+/g, " ").trim();
}

type Props = {
  compact: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  room: Room;
  shoppingKey: string;
  add?: (id: ProductId, pointer?: number) => void;
};

export function FurnitureCatalog({ compact, open, setOpen, room, shoppingKey, add }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const productDialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const pageSize = compact ? sheetPageSize : desktopPageSize;
  const sheetStart = useRef<number | null>(null);
  const backdropPress = useRef(false);
  const [narrow, setNarrow] = useState(false);
  const drawer = compact || narrow;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(recommended);
  const [retailer, setRetailer] = useState("All");
  const [shopping, setShopping] = useState(false);
  const [detailId, setDetailId] = useState<ProductId | null>(null);
  const [offset, setOffset] = useState(0);
  const deferredRoom = useDeferredValue(room);
  const showRecommended = open && !shopping && category === recommended;
  const suggestions = useMemo(() => showRecommended ? recommendFurniture(deferredRoom) : [], [showRecommended, deferredRoom]);

  useLayoutEffect(() => {
    const media = window.matchMedia(drawerQuery);
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    const dialog = panel.current;
    if (!open) {
      setShopping(false);
      return;
    }
    if (!dialog) return;
    setExpanded(false);
    dialog.showModal();
    return () => dialog.close();
  }, [open, drawer]);

  useLayoutEffect(() => {
    const dialog = productDialog.current;
    if (open && detailId && dialog && !dialog.open) dialog.showModal();
  }, [open, drawer, detailId]);

  const press = useRef<PointerEvent<HTMLElement> | null>(null);
  const dragged = useRef(false);
  function cardDrag(id: ProductId) {
    return {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        dragged.current = false;
        if (!add || e.pointerType === "touch") return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = e;
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const start = press.current;
        if (start?.pointerId !== e.pointerId || !e.buttons || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 6) return;
        press.current = null;
        dragged.current = true;
        e.currentTarget.releasePointerCapture(e.pointerId);
        addItem(id, e.pointerId);
      },
      onLostPointerCapture() { press.current = null; },
    };
  }

  function addItem(id: ProductId, pointer?: number) {
    if (!add) return;
    add(id, pointer);
    if (drawer) setOpen(false);
  }

  const query = searchable(search);
  const matches = !open || shopping || showRecommended ? [] : productIds.filter(id => {
    const product = products[id];
    const group = categories[product.category];
    return (category === allFurniture || category === group) && (retailer === "All" || retailer === product.retailer) &&
      searchable(`${product.name} ${product.retailer} ${product.category} ${group} ${product.color}`).includes(query);
  });
  const items = showRecommended ? suggestions.map(item => item.id) : matches;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(Math.floor(offset / pageSize) + 1, pages);
  const start = (currentPage - 1) * pageSize;
  const firstPage = Math.max(1, Math.min(currentPage - 1, pages - 2));
  const pageNumbers = Array.from({ length: Math.min(3, pages) }, (_, i) => firstPage + i);

  useLayoutEffect(() => {
    results.current?.scrollTo(0, 0);
    panel.current?.scrollTo(0, 0);
  }, [search, category, retailer, start, shopping]);

  useEffect(() => {
    if (!open || shopping || !query) return;
    const timer = setTimeout(() => track("furniture_search", { results: matches.length, category, retailer }), 650);
    return () => clearTimeout(timer);
  }, [open, shopping, query, matches.length, category, retailer]);

  function changePage(page: number) {
    if (page === currentPage) return;
    track("catalog_page", { page });
    setOffset((page - 1) * pageSize);
  }

  if (!open) return null;

  const detailProduct = detailId ? products[detailId] : undefined;
  const detailSize = detailProduct?.dimensionsInches;
  const detailHint = suggestions.find(item => item.id === detailId)?.hint;

  const content = (
    <>
      {compact && <button className="sheet-handle" aria-label={expanded ? "Collapse catalog" : "Expand catalog"}
        aria-expanded={expanded} onClick={event => { if (!event.detail) setExpanded(!expanded); }}
        onPointerDown={event => {
          sheetStart.current = event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerCancel={() => { sheetStart.current = null; }}
        onPointerUp={event => {
          if (sheetStart.current === null) return;
          const delta = event.clientY - sheetStart.current;
          sheetStart.current = null;
          if (Math.abs(delta) <= 35) setExpanded(!expanded);
          else if (delta < 0) setExpanded(true);
          else if (expanded) setExpanded(false);
          else setOpen(false);
        }} />}
      <div className="catalog-heading">
        <div className="catalog-tabs" role="group" aria-label="Furniture panel view">
          <button aria-pressed={!shopping} onClick={() => setShopping(false)}><Icon name="add" /> Add Furniture</button>
          <button aria-pressed={shopping} onClick={() => setShopping(true)}><Icon name="list" /> Shopping List</button>
        </div>
        <button className="catalog-close" aria-label="Close furniture catalog" title="Close catalog" onClick={() => setOpen(false)}>×</button>
      </div>
      {shopping ? <ShoppingList key={shoppingKey} storageKey={shoppingKey} items={room.defaultLayout.furniture} /> : <>
      {showRecommended && <div className="catalog-intro">
        <span><Icon name="sparkles" /></span>
        <h2>Recommended</h2>
      </div>}
      <div className="catalog-tools">
        <label className="catalog-search"><Icon name="search" />
          <input type="search" aria-label="Search furniture" placeholder="Search furniture, e.g. mini fridge" value={search} onChange={event => {
            const value = event.target.value;
            setSearch(value);
            if (category === recommended && searchable(value)) setCategory(allFurniture);
            setOffset(0);
          }} />
        </label>
        <div className="catalog-filters">
          <label><Icon name="tag" /><span>Category</span>
            <select value={category} onChange={event => {
              const value = event.target.value;
              track("furniture_filter", { category: value });
              setCategory(value);
              if (value === recommended) setRetailer("All");
              if (value === recommended) setSearch("");
              setOffset(0);
            }}>
              {views.map(view => <option key={view}>{view}</option>)}
            </select>
          </label>
          <label><Icon name="store" /><span>Retailer</span>
            <select value={retailer} onChange={event => {
              track("furniture_filter", { retailer: event.target.value });
              setRetailer(event.target.value);
              if (category === recommended) setCategory(allFurniture);
              setOffset(0);
            }}>
              <option value="All">All retailers</option>
              {retailers.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="catalog-results" ref={results} aria-label={category}>
        <div className="product-list">
          {items.slice(start, start + pageSize).map(id => {
            const product = products[id];
            const { name } = product;
            return <article className="product-card" key={id}>
              <button className="product-open" aria-haspopup="dialog"
                {...cardDrag(id)} onClick={event => {
                  if (!event.detail || !dragged.current) {
                    track("product_view", { product: id, category: product.category, retailer: product.retailer });
                    setDetailId(id);
                  }
                }}>
                <span className="product-thumb"><FurnitureThumbnail id={id} /></span>
                <strong className="product-name" title={name}>{name}</strong>
                <span className="product-info">
                  {product.regularPriceUsd != null && <strong className="product-price">${product.regularPriceUsd.toFixed(2)}</strong>}
                  <span className="product-retailer">{product.retailer}</span>
                </span>
              </button>
              <button className="catalog-add" disabled={!add} title={add ? undefined : "Requires a 3D view"} onClick={() => addItem(id)} aria-label={`Add ${name} to room`}>＋ Add</button>
            </article>;
          })}
        </div>
        {!items.length && <p role="status">No matching furniture. Try another search or filter.</p>}
      </div>
      {items.length > 0 && <nav className="catalog-pagination" aria-label="Furniture results pages">
        <button className="catalog-page-step" disabled={currentPage === 1} onClick={() => changePage(currentPage - 1)}>‹ Previous</button>
        <div className="catalog-page-numbers">
          {pageNumbers.map(number => <button key={number} aria-label={`Page ${number}`}
            aria-current={number === currentPage ? "page" : undefined} onClick={() => changePage(number)}>{number}</button>)}
        </div>
        <span className="visually-hidden" aria-live="polite">Page {currentPage} of {pages}</span>
        <button className="catalog-page-step" disabled={currentPage === pages} onClick={() => changePage(currentPage + 1)}>Next ›</button>
      </nav>}
      {detailId && detailProduct && <dialog className="catalog-product-dialog" ref={productDialog}
        aria-labelledby="catalog-product-title" onClose={() => setDetailId(null)}
        onCancel={event => event.stopPropagation()}
        onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>
        <div className="catalog-detail-heading">
          <h2 id="catalog-product-title">{detailProduct.name}</h2>
          <button className="catalog-close" onClick={() => productDialog.current?.close()} aria-label="Close product details">×</button>
        </div>
        <div className="catalog-detail-image"><FurnitureThumbnail id={detailId} /></div>
        <div className="catalog-detail-price">
          {detailProduct.regularPriceUsd != null && <strong>${detailProduct.regularPriceUsd.toFixed(2)}</strong>}
          <span>{detailProduct.retailer}</span>
        </div>
        {detailSize && <p>{detailSize.length}″ W × {detailSize.depth}″ D{detailSize.height != null && ` × ${detailSize.height}″ H`}</p>}
        {detailProduct.color && <p>{detailProduct.color}</p>}
        {detailProduct.materials && <p>{detailProduct.materials}</p>}
        {detailProduct.sizeNote && <p>{detailProduct.sizeNote}</p>}
        {detailHint && <p className="catalog-detail-hint">{detailHint}</p>}
        <div className="catalog-detail-actions">
          <a className="catalog-page-step" onClick={() => track("retailer_click", { source: "detail", product: detailId, category: detailProduct.category, retailer: detailProduct.retailer })}
            href={detailProduct.affiliateUrl ?? detailProduct.productUrl}
            target="_blank" rel="noopener noreferrer">View at {detailProduct.retailer} <Icon name="external" /></a>
          <button className="catalog-add" disabled={!add} title={add ? undefined : "Requires a 3D view"} onClick={() => {
            productDialog.current?.close();
            setDetailId(null);
            addItem(detailId);
          }}>＋ Add to room</button>
        </div>
      </dialog>}
      </>}
    </>
  );

  if (drawer) return (
    <dialog id="furniture-catalog" className="furniture-catalog" data-expanded={expanded} ref={panel} aria-label="Furniture catalog"
      onCancel={() => setOpen(false)}
      onPointerDown={event => {
        backdropPress.current = event.target === panel.current && event.clientY < event.currentTarget.getBoundingClientRect().top;
      }}
      onPointerCancel={() => { backdropPress.current = false; }}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (compact && !backdropPress.current) return;
        if (event.target === panel.current && (event.clientX < rect.left || event.clientY < rect.top)) setOpen(false);
      }}>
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
