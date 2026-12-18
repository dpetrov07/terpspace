# Furniture from product images

The app reads `src/data/product-catalog.json` and loads GLBs only when placed. Generation runs separately on CPU. Next.js and saved layouts need no Python, model weights, API keys or GPU.

## Generate

From the repo root, set up a dedicated Python 3.11 environment once. The Blender wheel requires a compatible Python version. Setup downloads TripoSR, the 1.7 GB checkpoint and DINO configuration. Subsequent runs work offline.

```sh
python3.11 -m venv furniture/generated/venv
source furniture/generated/venv/bin/activate
python -m pip install -r scripts/furniture/requirements.txt
sh scripts/furniture/setup.sh
```

1. Save an authorized transparent cutout in `furniture/images/`. Use a single, fully visible object with diffuse light and no floor shadow. A three-quarter photo helps with depth. Use a straight front elevation for a cabinet, open grid or rotationally symmetric lamp.
2. Copy a similar entry in [products.json](../furniture/products.json). Give it a permanent lowercase, hyphenated ID. Set the retailer, name, product URL, category, color and hex, and overall inches. `length` means width across the front. Reuse categories from `src/data/products.ts` and a fallback `base` from `ProductModel.tsx` (default `box`). Prices and affiliate links are optional.
3. Record the image source and license. Set `commercialUse` to true only after checking rights to use the input, distribute the derived model and publish the thumbnail. The publisher checks the declaration. A purchase link alone gives no image rights.
4. Run one ID, several IDs, or omit IDs for the full batch.

```sh
python scripts/furniture/generate.py ikea-sandsberg-30605423
python scripts/furniture/generate.py ikea-kallax-20631663 ikea-raskog-40582181
python scripts/furniture/generate.py
```

Inspect the published PNG and, when needed, render a larger second view. The final arguments are square pixels and horizontal camera offset. Set `BLENDER_PYTHON` for the publisher if `bpy` lives in a separate Python environment.

```sh
python scripts/furniture/render.py public/product-models/ikea-sandsberg-30605423.glb furniture/generated/check.png 768 -1.15
```

Commit source images and settings, `public/product-models/`, `public/product-thumbnails/` and `src/data/product-catalog.json` together. The publisher updates entries by ID and retains older entries for saved layouts. It reuses unchanged assets, including for link and price edits. Image bytes and provider select a cached field in ignored `furniture/generated/`. Color variants and processing changes share that inference. Use `--force` after editing the processing code. To rerun inference, move the matching cached `.npy` out of the directory and use `--force`.

For size variants with the same shape and finish, set `modelFrom` to the original product ID and omit `settings`. Keep the variant's own listing, measurements and image rights. The publisher renders a scaled thumbnail and records the XYZ scale for the shared GLB. Publish the family together when changing its source. For KALLAX, use `cells: [columns, rows]` to repeat the detected openings instead of stretching the entire shelf.

## Review and adjustment

Start with empty `settings` for a new shape. TripoSR predicts density and color, and the default mesh uses interpolated vertex colors. Inspect legs, holes, rear surfaces and symmetry. The exporter fits overall dimensions independently on each axis, centers the footprint, and puts the lowest point at Y = 0 in meters. The front faces +Z. This preserves placement bounds, even when the inferred interior detail is approximate.

- Set `rotate` to X/Y/Z degrees for a tilted or oblique input. `mirror` of 1 or -1 retains the right or left half. `floor` levels uneven feet by clipping a fraction of the height before fitting. Lower `threshold` from 25 to recover thin parts. Increase `smooth` to reduce ripples.
- The `front` fit flattens appliance faces and projects the original label detail. Increase `seam` when a recessed drawer loses its texture. `grid` detects openings in a straight-on shelf. `tiers` fits repeated open trays to the inferred height bands. `radial` revolves an upright silhouette directly when thin poles disappear in the neural field.
- `swatch` selects a normalized left/top/right/bottom rectangle of the cropped image for UV tiling. `repeat`, `tint`, `metal` and `roughness` tune the finish. The chair’s `perforated` fit uses a surface pattern. Small perforations, controls and drawer pulls are texture details. Hidden surfaces and casters are estimates.

The tracked cutouts are original OpenAI ImageGen outputs under the [output terms](https://openai.com/policies/terms-of-use/). See the [prompts](../furniture/prompts.json). Retailer listings supply product facts and purchase links. The models are unofficial approximations. NYHAMN uses its seated footprint, TÅGARP uses the widest diameter and FEJKA uses the pot diameter for placement. The [Core 300S-P specs](https://levoit.com/products/core-300s-p-smart-air-purifier) supply the Amazon variant's dimensions.

## University furniture

Run `python scripts/furniture/umd.py` in the same environment to publish the four shared GLBs and Blender thumbnails under `public/university-models/`. Optional arguments are `desk`, `bed`, `chair` and `dresser`. These measured models use the [hall specifications](PYON_CHEN_FURNITURE_SPECS.md), reference photos and the existing oak texture. They skip neural inference to preserve openings, adjustable supports and exact contact surfaces. Keep `lift-` on the movable bed nodes. The renderer offsets them from the 30-inch setting without moving the end frames. Physical sizes live in the hall furniture definitions and must match the export.

The shared room renderer uses locally optimized color, OpenGL normal and roughness maps from Poly Haven’s [Red Oak Veneer](https://polyhaven.com/a/red_oak_veneer) and [Laminate Floor 03](https://polyhaven.com/a/laminate_floor_03), both [CC0](https://polyhaven.com/license). The honey finish and gray-brown planks follow the [UMD Pyon-Chen double photo](https://reslife.umd.edu/sites/default/files/inline-images/students-pyon-chen-room.jpg). The renderer replaces the GLB oak material while retaining the panel UVs. Keep U along the grain and the 37 × 20 inch UV scale in `umd.py`. The three floor maps share the same staggered 3.04 × 4.2 m tile.

## Provider choice

[TripoSR](https://github.com/VAST-AI-Research/TripoSR) and its [MIT weights](https://huggingface.co/stabilityai/TripoSR) ran locally on Apple silicon with no per-item fee. The batch reuses one network. For another provider, register a callable in `generate.py` returning a textured, Y-up Trimesh. The publisher handles final sizing, export, preview and catalog updates.

| Alternative | Trade-off for this catalog |
| --- | --- |
| [Meshy](https://docs.meshy.ai/en/api/pricing) | Hosted PBR and multiview batches without local GPU requirements. A standard textured 7.5 request costs 30 credits and requires Pro or higher. [Paid plans include commercial use](https://docs.meshy.ai/en/webapp/pricing). |
| [Tripo API](https://developers.tripo3d.ai/en/pricing) | Hosted H3.5 with standard texture lists at $0.40 per image, with multiview available. Check [paid output rights](https://www.tripo3d.ai/en/about-us) and API terms before use. |
| [Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) | PBR synthesis with 29 GB VRAM listed for shape and texture together. The [community license](https://huggingface.co/tencent/Hunyuan3D-2.1/blob/main/LICENSE) has territory and scale restrictions. |
| [TRELLIS](https://github.com/microsoft/TRELLIS) | Detailed textured meshes on Linux with NVIDIA CUDA and 16 GB VRAM. MIT models and most code, with separate submodule terms. |

Only the local workflow was tested. Review current rates and commercial terms before enabling any hosted service.
