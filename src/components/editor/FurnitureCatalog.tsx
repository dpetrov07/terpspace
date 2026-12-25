import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Room } from "@/data/room";
import { recommendFurniture } from "@/lib/furniture-recommendations";
import { Icon } from "../PlanHeader";
import { FurnitureThumbnail } from "../FurnitureThumbnail";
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
const pageSize = 20;
const drawerQuery = "(max-width: 1320px)";

function searchable(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[-\s]+/g, " ").trim();
}

type Props = {
  open: boolean;
  setOpen: (open: boolean) => void;
  room: Room;
  add: (id: ProductId, pointer?: number) => void;
};

export function FurnitureCatalog({ open, setOpen, room, add }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const productDialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(recommended);
  const [retailer, setRetailer] = useState("All");
  const [shop, setShop] = useState(false);
  const [detailId, setDetailId] = useState<ProductId | null>(null);
  const [page, setPage] = useState(1);
  const deferredRoom = useDeferredValue(room);
  const showRecommended = open && category === recommended;
  const suggestions = useMemo(() => showRecommended ? recommendFurniture(deferredRoom) : [], [showRecommended, deferredRoom]);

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
        if (e.pointerType === "touch") return;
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
    add(id, pointer);
    if (drawer) setOpen(false);
  }

  function changeTab(value: boolean) {
    if (value === shop) return;
    setShop(value);
    setCategory(value ? allFurniture : recommended);
    if (!value) {
      setSearch("");
      setRetailer("All");
    }
    setPage(1);
  }

  const query = searchable(search);
  const matches = productIds.filter(id => {
    const product = products[id];
    const group = categories[product.category];
    return (category === allFurniture || category === group) && (retailer === "All" || retailer === product.retailer) &&
      searchable(`${product.name} ${product.retailer} ${product.category} ${group} ${product.color}`).includes(query);
  });
  const items = showRecommended ? suggestions.map(item => item.id) : matches;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;
  const firstPage = Math.max(1, Math.min(currentPage - 1, pages - 2));
  const pageNumbers = Array.from({ length: Math.min(3, pages) }, (_, i) => firstPage + i);

  useLayoutEffect(() => {
    results.current?.scrollTo(0, 0);
    panel.current?.scrollTo(0, 0);
  }, [search, category, retailer, start]);

  if (!open) return null;

  const detailProduct = detailId ? products[detailId] : undefined;
  const detailSize = detailProduct?.dimensionsInches;
  const detailHint = suggestions.find(item => item.id === detailId)?.hint;

  const content = (
    <>
      <div className="catalog-heading">
        <div className="catalog-tabs" role="group" aria-label="Furniture panel view">
          <button aria-pressed={!shop} onClick={() => changeTab(false)}><Icon name="add" /> Add Furniture</button>
          <button aria-pressed={shop} onClick={() => changeTab(true)}><Icon name="shop" /> Shop Furniture</button>
        </div>
        <button className="catalog-close" aria-label="Close furniture catalog" title="Close catalog" onClick={() => setOpen(false)}>×</button>
      </div>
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
            setPage(1);
          }} />
        </label>
        <div className="catalog-filters">
          <label><Icon name="tag" /><span>Category</span>
            <select value={category} onChange={event => {
              const value = event.target.value;
              setCategory(value);
              if (value === recommended) setRetailer("All");
              if (value === recommended) setSearch("");
              setPage(1);
            }}>
              {views.filter(view => !shop || view !== recommended).map(view => <option key={view}>{view}</option>)}
            </select>
          </label>
          <label><Icon name="store" /><span>Retailer</span>
            <select value={retailer} onChange={event => {
              setRetailer(event.target.value);
              if (category === recommended) setCategory(allFurniture);
              setPage(1);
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
                  if (!event.detail || !dragged.current) setDetailId(id);
                }}>
                <span className="product-thumb"><FurnitureThumbnail id={id} /></span>
                <strong className="product-name" title={name}>{name}</strong>
                <span className="product-info">
                  {product.regularPriceUsd != null && <strong className="product-price">${product.regularPriceUsd.toFixed(2)}</strong>}
                  <span className="product-retailer">{product.retailer}</span>
                </span>
              </button>
              <button className="catalog-add" onClick={() => addItem(id)} aria-label={`Add ${name} to room`}>＋ Add</button>
            </article>;
          })}
        </div>
        {!items.length && <p role="status">No matching furniture. Try another search or filter.</p>}
      </div>
      {items.length > 0 && <nav className="catalog-pagination" aria-label="Furniture results pages">
        <button className="catalog-page-step" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹ Previous</button>
        <div className="catalog-page-numbers">
          {pageNumbers.map(number => <button key={number} aria-label={`Page ${number}`}
            aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>)}
        </div>
        <span className="visually-hidden" aria-live="polite">Page {currentPage} of {pages}</span>
        <button className="catalog-page-step" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next ›</button>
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
          <a className="catalog-page-step" href={detailProduct.affiliateUrl ?? detailProduct.productUrl}
            target="_blank" rel="noopener noreferrer">View at {detailProduct.retailer} <Icon name="external" /></a>
          <button className="catalog-add" onClick={() => {
            productDialog.current?.close();
            setDetailId(null);
            addItem(detailId);
          }}>＋ Add to room</button>
        </div>
      </dialog>}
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
