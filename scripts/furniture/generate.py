"""Publish one or more licensed product cutouts to the static DormPlanner catalog."""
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


# Providers take a cutout, cache key and product and return a textured Y-up Trimesh.
PROVIDERS = {"triposr": triposr}


def publish(sku, item, previous, force):
    if not re.fullmatch(r"[a-z0-9-]+", sku):
        raise ValueError(f"Invalid product ID {sku}")
    if item.get("commercialUse") is not True or not item.get("license") or not item.get("source"):
        raise ValueError(f"{sku} needs a source and commercial-use clearance")
    image_path = INPUT / "images" / item["image"]
    settings = item.get("settings", {})
    provider = item.get("provider", "triposr")
    key = sha256(provider.encode() + image_path.read_bytes()).hexdigest()
    inputs = [key, settings, item["dimensionsInches"], item["colorHex"]]
    digest = sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()[:16]
    glb = PUBLIC / f"product-models/{sku}.glb"
    thumbnail = PUBLIC / f"product-thumbnails/{sku}.png"
    src = f"/product-models/{sku}.glb?v={digest}"
    rebuild = force or not glb.exists() or previous.get("model", {}).get("src") != src
    if rebuild:
        image = Image.open(image_path).convert("RGBA")
        image = image.crop(image.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox())
        mesh = PROVIDERS[provider](image, key, item)
        normalize(mesh, dimensions(item))
        model = CACHE / f"{sku}.glb"
        mesh.export(model, include_normals=True)
        print(f"{sku}  {len(mesh.faces)} triangles, {model.stat().st_size//1024} KiB", flush=True)
    else:
        model = glb
        print(f"{sku}  cached")
    if rebuild or not thumbnail.exists():
        preview = CACHE / f"{sku}.png"
        subprocess.run([os.environ.get("BLENDER_PYTHON", sys.executable), HERE / "render.py",
                        model, preview, "256", ".55"], check=True, stdout=subprocess.DEVNULL)
        if rebuild:
            glb.write_bytes(model.read_bytes())
        thumbnail.write_bytes(preview.read_bytes())

    product = {k: item[k] for k in ("name", "category", "retailer", "color", "colorHex",
               "productUrl", "regularPriceUsd", "affiliateUrl", "dimensionsInches") if k in item}
    product.update(id=sku, thumbnail=f"/product-thumbnails/{sku}.png?v={digest}", model={
        "kind": "glb", "src": src, "base": item.get("base", "box"), "representation": "approximate",
        "license": item["license"], "attribution": item["source"],
    })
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
    for sku in args.ids or items:
        product = publish(sku, items[sku], catalog.get(sku, {}), args.force)
        if product != catalog.get(sku):
            catalog[sku] = product
            CATALOG.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
