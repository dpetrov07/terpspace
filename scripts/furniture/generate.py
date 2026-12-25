"""Publish one or more licensed product cutouts to the static TerpSpace catalog."""
import argparse
from hashlib import sha256
from datetime import date
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
INPUT = ROOT / "furniture"
CACHE = INPUT / "generated"
PUBLIC = ROOT / "public"
CATALOG = ROOT / "src/data/product-catalog.json"


def triposr(image, key, item):
    import numpy as np
    from mesh import build

    if item.get("settings", {}).get("fit") == "radial":
        return build(None, image, item)
    path = CACHE / f"{key}.npy"
    if not path.exists():
        from triposr import infer
        temp = path.with_suffix(".tmp.npy")
        infer(image, temp)
        temp.replace(path)
    return build(np.load(path).astype("f"), image, item)


def fitted(image, key, item):
    from fitted import fit_product

    return fit_product(item)


# Providers return textured Y-up geometry for the common scale, export and thumbnail steps.
PROVIDERS = {"triposr": triposr, "fitted": fitted}


def publish(sku, item, previous, force, shared=None):
    from PIL import Image
    from mesh import dimensions, normalize

    if not re.fullmatch(r"[a-z0-9-]+", sku):
        raise ValueError(f"Invalid product ID {sku}")
    if item.get("commercialUse") is not True or not item.get("license") or not item.get("source"):
        raise ValueError(f"{sku} needs a source and commercial-use clearance")
    settings = item.get("settings", {})
    provider = item.get("provider", "triposr")
    image_path = INPUT / "images" / item["image"] if "image" in item else None
    if image_path is None and provider != "fitted":
        raise ValueError(f"{sku} needs a licensed input image")
    key = sha256(provider.encode() + (image_path.read_bytes() if image_path else b"")).hexdigest()
    inputs = [key, settings, item["dimensionsInches"], item["colorHex"]]
    if shared:
        inputs.append(shared["model"]["src"])
    digest = sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()[:16]
    model_id = item.get("modelFile", sku)
    glb = PUBLIC / f"product-models/{model_id}.glb"
    thumbnail = PUBLIC / f"product-thumbnails/{sku}.png"
    src = shared["model"]["src"] if shared else f"/product-models/{model_id}.glb?v={digest}"
    preview_url = f"/product-thumbnails/{sku}.png?v={digest}"
    rebuild = force or previous.get("thumbnail") != preview_url or not thumbnail.exists()
    placement = previous.get("placementInches")
    if shared:
        model = PUBLIC / src.split("?")[0].lstrip("/")
        scale = (dimensions(item) / dimensions(shared)).tolist()
    elif rebuild or not glb.exists():
        rebuild = True
        image = None
        if image_path:
            image = Image.open(image_path).convert("RGBA")
            image = image.crop(image.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox())
        mesh = PROVIDERS[provider](image, key, item)
        placement = mesh.metadata.get("placement")
        normalize(mesh, dimensions(item))
        model = CACHE / f"{sku}.glb"
        mesh.export(model, include_normals=True)
        parts = mesh.geometry.values() if hasattr(mesh, "geometry") else [mesh]
        triangles = sum(len(part.faces) for part in parts)
        print(f"{sku}  {triangles} triangles, {model.stat().st_size//1024} KiB", flush=True)
    else:
        model = glb
        print(f"{sku}  cached")
    if rebuild:
        preview = CACHE / f"{sku}.png"
        render_options = ["--fitted"] if provider == "fitted" else []
        subprocess.run([os.environ.get("BLENDER_PYTHON", sys.executable), HERE / "render.py",
                        model, preview, "256", ".55", *(map(str, scale) if shared else []),
                        *render_options], check=True, stdout=subprocess.DEVNULL)
        if not shared:
            glb.write_bytes(model.read_bytes())
        thumbnail.write_bytes(preview.read_bytes())

    product = {k: item[k] for k in ("name", "category", "retailer", "color", "colorHex",
               "productUrl", "regularPriceUsd", "affiliateUrl", "dimensionsInches", "sizeNote", "materials") if k in item}
    if placement:
        product["placementInches"] = placement
    product.update(id=sku, thumbnail=preview_url, model={
        "kind": "glb", "src": src, "base": item.get("base", "box"), "representation": "approximate",
        "license": item["license"], "attribution": item["source"],
    })
    if shared:
        product["model"]["scale"] = scale
    return product


INVENTORY = ROOT / "private/furniture-inventory.json"


def listing(product):
    url = urlsplit(product["productUrl"])
    identifier = url.path.rstrip("/").split("/")[-1]
    if product["retailer"] == "Wayfair":
        identifier = re.search(r"(?i)piid=(\d+)", url.query).group(1)
    elif product["retailer"] in ("IKEA", "Target"):
        identifier = re.search(r"\d+$", identifier).group()
    return {"retailer": product["retailer"], "retailerProductId": identifier}


def added_dates():
    history = subprocess.run(["git", "log", "--reverse", "--format=%as", "-p", "--",
                              CATALOG.relative_to(ROOT)], cwd=ROOT, capture_output=True, text=True)
    dates = {}
    for line in history.stdout.splitlines():
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", line):
            day = line
        elif match := re.match(r'^\+  "([^"]+)": \{', line):
            dates.setdefault(match.group(1), day)
    return dates


def refresh_inventory(catalog, items, previous=None):
    if previous is None:
        previous = json.loads(INVENTORY.read_text()) if INVENTORY.exists() else {}
    dates = added_dates() if catalog.keys() - previous.keys() else {}
    inventory = {}
    for sku, product in catalog.items():
        item = items.get(sku, {})
        source = items.get(item.get("modelFrom"), item)
        model = product["model"]
        procedural = source.get("provider") == "fitted" or source.get("settings", {}).get("fit") == "radial"
        paths = {"modelPath": model["src"].split("?")[0], "thumbnailPath": product["thumbnail"].split("?")[0]}
        issues = [f"Missing {path}" for path in paths.values() if not (PUBLIC / path.lstrip("/")).is_file()]
        status = "missing asset" if issues else model["representation"]
        if product.get("sizeNote"):
            issues.append(product["sizeNote"])
        inventory[sku] = {
            "name": product["name"], "category": product["category"], **listing(product),
            "productUrl": product["productUrl"], "dimensionsInches": product["dimensionsInches"],
            "regularPriceUsd": product.get("regularPriceUsd"), **paths,
            "generationMethod": "procedural" if procedural else "AI-generated",
            "qualityStatus": status, "issues": issues,
            "dateAdded": previous.get(sku, {}).get("dateAdded") or dates.get(sku),
        }
    INVENTORY.parent.mkdir(exist_ok=True)
    INVENTORY.write_text(json.dumps(inventory, indent=2, ensure_ascii=False) + "\n")
    return inventory


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory-only", action="store_true", help="Refresh private inventory without generating assets")
    parser.add_argument("ids", nargs="*", help="Stable IDs (default all products)")
    parser.add_argument("--force", action="store_true", help="Reprocess cached inference")
    args = parser.parse_args()
    items = json.loads((INPUT / "products.json").read_text())
    catalog = json.loads(CATALOG.read_text()) if CATALOG.exists() else {}
    inventory = refresh_inventory(catalog, items)
    if args.inventory_only:
        return

    CACHE.mkdir(exist_ok=True)
    for folder in ("product-models", "product-thumbnails"):
        (PUBLIC / folder).mkdir(exist_ok=True)
    ids = args.ids or items
    sources = [items[sku]["modelFrom"] for sku in ids if "modelFrom" in items[sku]]
    batch = dict.fromkeys([*sources, *ids])
    owners = {}
    for sku, record in {**inventory, **{sku: listing(items[sku]) for sku in batch}}.items():
        identity = (record["retailer"].casefold(), record["retailerProductId"].casefold())
        if identity in owners:
            parser.error(f"{sku} duplicates {owners[identity]} ({identity[0]} {identity[1]})")
        owners[identity] = sku

    for sku in batch:
        shared = catalog.get(items[sku].get("modelFrom"))
        product = publish(sku, items[sku], catalog.get(sku, {}), args.force, shared)
        if product != catalog.get(sku):
            if sku not in catalog:
                inventory[sku] = {"dateAdded": date.today().isoformat()}
            catalog[sku] = product
            CATALOG.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
            inventory = refresh_inventory(catalog, items, inventory)


if __name__ == "__main__":
    main()
