# Beta asset inventory · 2026-12-18

## Included

| Material | Basis and obligations |
| --- | --- |
| Four sample rooms | Original rectangular planning examples from [public dimensions](../src/data/public-halls.json). No plan excerpts. The 544 numbered rooms, PDFs and traces stay private pending permission and privacy review. |
| 65 product GLBs and 78 PNG previews | All 78 [records](../furniture/products.json) match the generation fingerprints and 36 [prompted cutouts](../furniture/prompts.json). Trimesh exports have no external resources. Blender renders the previews. Retailer links supply facts, not image rights. These are unofficial approximations. |
| University furniture | Four original [scripted models](../scripts/furniture/umd.py) based on [measurements](PYON_CHEN_FURNITURE_SPECS.md), with a project-rendered chair thumbnail and original SVG silhouettes. Reference photos and diagrams are excluded. |
| Wood, floor and plaster | Adapted [Red Oak Veneer](https://polyhaven.com/a/red_oak_veneer), [Laminate Floor 03](https://polyhaven.com/a/laminate_floor_03) and [White Plaster 02](https://polyhaven.com/a/white_plaster_02) from Poly Haven. Plaster checksum matches the publisher. [CC0](https://polyhaven.com/license) allows redistribution without credit. |
| Library photograph | [Meihe Chen, McKeldin Library Jan 2019](https://commons.wikimedia.org/wiki/File:McKeldin_Library_Jan_2019.jpg). Keep credit, source, square crop disclosure and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) on the photo and adaptations. |
| Graphics | DormPlanner SVG, interface icons, procedural decor and the hills, sunset, prints and weave SVGs are project artwork. The static social card uses that logo and rasterized [Geist](https://github.com/vercel/geist-font) lettering (OFL 1.1). No font files ship. No official UMD logo, seal or mascot identified in the shipped graphics. Keep school names descriptive and the unofficial label. [UMD logo rules](https://brand.umd.edu/visual-identity/logos). |

[OpenAI terms](https://openai.com/policies/terms-of-use/) assign output rights to the user where permitted. Users must hold rights to inputs. The project records original generated inputs with no retailer photo inputs documented. This relies on those records and does not establish exclusive rights or clear third-party logos and designs. Replace any disputed product with the existing procedural model and an original thumbnail.

The actual converter runs locally. [TripoSR code](https://github.com/VAST-AI-Research/TripoSR) and [weights](https://huggingface.co/stabilityai/TripoSR) are MIT. No separate output restriction or reference-image license was found. Keep MIT notices if distributing the tools or weights. Neither ships here. No hosted conversion plan is involved.

## Withheld in private/assets

- [Resident Life](https://reslife.umd.edu/explore-halls/residence-halls/heritage-community) hall photos lack documented redistribution rights. Use the building icon or obtain original photos with written permission.
- Source or permission is unresolved for `maryland.png`, `quad.webp`, `prints.webp`, `knit.webp` and `oak-veneer-03.jpg`. Use text, original SVGs and CC0 oak. The previous bed, desk and dresser GLBs embedded that JPEG. Keep those originals and their renders private. Unused legacy thumbnails and spare floor maps are also archived.

## Software

Ship [credits and license texts](../public/THIRD-PARTY-NOTICES.txt) with the app. The locked nonoptional runtime packages and Next.js bundled notices cover MIT, ISC, BSD, 0BSD, Apache 2.0 and CC BY 4.0 browser data. Retain copyright, permission and attribution notices. Some npm archives omit license files. Fiber and maath use upstream texts, stats-gl uses its declared MIT terms and author credit. Recheck notices after dependency changes. Optional native Next.js and Sharp/libvips binaries stay server-side. Review platform licenses, including LGPL source obligations, before distributing server binaries or containers.
