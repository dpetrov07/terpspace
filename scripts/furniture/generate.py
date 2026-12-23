"""Publish one or more licensed product cutouts to the static TerpSpace catalog."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys

import numpy as np
from PIL import Image

from fitted import fit_product
from mesh import build, dimensions, normalize

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
INPUT = ROOT / "furniture"
CACHE = INPUT / "generated"
PUBLIC = ROOT / "public"
CATALOG = ROOT / "src/data/product-catalog.json"


def triposr(image, key, item):
    if item.get("settings", {}).get("fit") == "radial":
        return build(None, image, item)
    path = CACHE / f"{key}.npy"
    if not path.exists():
        from triposr import infer
        temp = path.with_suffix(".tmp.npy")
        infer(image, temp)
        temp.replace(path)
    return build(np.load(path).astype("f"), image, item)


# Providers return textured Y-up geometry for the common scale, export and thumbnail steps.
PROVIDERS = {"triposr": triposr, "fitted": lambda image, key, item: fit_product(item)}


def publish(sku, item, previous, force, shared=None):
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
    glb = PUBLIC / f"product-models/{sku}.glb"
    thumbnail = PUBLIC / f"product-thumbnails/{sku}.png"
    src = shared["model"]["src"] if shared else f"/product-models/{sku}.glb?v={digest}"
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="Stable IDs (default all products)")
    parser.add_argument("--force", action="store_true", help="Reprocess cached inference")
    args = parser.parse_args()
    items = json.loads((INPUT / "products.json").read_text())
    catalog = json.loads(CATALOG.read_text()) if CATALOG.exists() else {}
    CACHE.mkdir(exist_ok=True)
    for folder in ("product-models", "product-thumbnails"):
        (PUBLIC / folder).mkdir(exist_ok=True)
    ids = args.ids or items
    sources = [items[sku]["modelFrom"] for sku in ids if "modelFrom" in items[sku]]
    for sku in dict.fromkeys([*sources, *ids]):
        shared = catalog.get(items[sku].get("modelFrom"))
        product = publish(sku, items[sku], catalog.get(sku, {}), args.force, shared)
        if product != catalog.get(sku):
            catalog[sku] = product
            CATALOG.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
