import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";
import { isProductId, products, type ProductId } from "@/data/products";
import type { FurniturePlacement } from "@/data/room";
import { FurnitureThumbnail } from "../FurnitureThumbnail";
import { Icon } from "../PlanHeader";

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function readOwned(key: string): ProductId[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isProductId) : [];
  } catch {
    return [];
  }
}

export function ShoppingList({ items, storageKey }: { items: FurniturePlacement[]; storageKey: string }) {
  const [owned, setOwned] = useState(() => readOwned(storageKey));
  const [message, setMessage] = useState("");
  const quantities = new Map<ProductId, number>();
  let count = 0;
  for (const { furnitureId } of items) {
    if (!isProductId(furnitureId)) continue;
    quantities.set(furnitureId, (quantities.get(furnitureId) ?? 0) + 1);
    count++;
  }

  let total = 0;
  let remaining = 0;
  const rows = Array.from(quantities, ([id, quantity]) => {
    const product = products[id];
    const alreadyOwned = owned.includes(id);
    const cents = product.regularPriceUsd == null ? null : Math.round(product.regularPriceUsd * 100) * quantity;
    total += cents ?? 0;
    if (!alreadyOwned) remaining += cents ?? 0;
    return {
      id, product, quantity, alreadyOwned, price: cents === null ? "Check price" : dollars(cents),
      url: product.affiliateUrl ?? product.productUrl,
    };
  });
  const priceNote = rows.some(row => row.product.regularPriceUsd == null) ? "Totals exclude products without a listed price." : "";

  useEffect(() => { track("shopping_open", { count }); }, []);

  function toggle(id: ProductId) {
    const next = owned.includes(id) ? owned.filter(item => item !== id) : [...owned, id];
    const info = { product: id, category: products[id].category, retailer: products[id].retailer, owned: next.includes(id) };
    setOwned(next);
    setMessage("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      track("shopping_owned", { ...info, success: true });
    } catch {
      track("shopping_owned", { ...info, success: false });
      setMessage("Ownership could not be saved on this device.");
    }
  }

  async function copyList() {
    const lines = rows.map(({ product, quantity, alreadyOwned, price, url }) =>
      `${quantity} × ${product.name} · ${product.retailer} · ${price}${alreadyOwned ? " · Already owned" : ""}\n${url}`);
    try {
      await navigator.clipboard.writeText([
        "TerpSpace Shopping List", ...lines,
        `Total estimated cost: ${dollars(total)}`, `Remaining purchase cost: ${dollars(remaining)}`, priceNote,
      ].filter(Boolean).join("\n\n"));
      track("shopping_copy", { count, success: true });
      setMessage("Shopping list copied.");
    } catch {
      track("shopping_copy", { count, success: false });
      setMessage("Could not copy. Allow clipboard access and try again.");
    }
  }

  return <>
    <div className="catalog-intro shopping-heading">
      <span><Icon name="sparkles" /></span>
      <div>
        <h2>Shopping List</h2>
        <p>Furniture in your room · {count} {count === 1 ? "item" : "items"}</p>
      </div>
    </div>
    <div className="catalog-results shopping-results" aria-label="Shopping List">
      {!count && <p>Add furniture to your room to build your shopping list.</p>}
      {rows.map(({ id, product, quantity, alreadyOwned, price, url }) => (
        <article key={id} className="shopping-row">
          <div className="shopping-thumb"><FurnitureThumbnail id={id} /></div>
          <div className="shopping-product">
            <strong>{product.name}</strong>
            <span>{product.retailer}</span>
            <a onClick={() => track("retailer_click", { source: "list", product: id, category: product.category, retailer: product.retailer })} href={url} target="_blank" rel="noopener noreferrer" aria-label={`View ${product.name} at ${product.retailer}`}>
              <span>View product</span><span>{product.retailer}</span> <Icon name="external" />
            </a>
          </div>
          <div className="shopping-price"><span>Qty {quantity}</span><strong>{price}</strong></div>
          <label className="shopping-owned">
            <input type="checkbox" checked={alreadyOwned} onChange={() => toggle(id)}
              aria-label={`Already Owned · ${product.name}`} />
            Already Owned
          </label>
        </article>
      ))}
    </div>
    <footer className="shopping-summary">
      <div aria-live="polite">
        <p>Total estimated cost <span>{dollars(total)}</span></p>
        <p>Remaining purchase cost <strong>{dollars(remaining)}</strong></p>
      </div>
      {priceNote && <small>{priceNote}</small>}
      {message && <small role="status">{message}</small>}
      <button type="button" disabled={!count} onClick={copyList}><Icon name="copy" /> Copy Shopping List</button>
    </footer>
  </>;
}
