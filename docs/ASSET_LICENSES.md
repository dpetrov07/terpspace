# Asset inventory

## Included

| Material | Basis and obligations |
| --- | --- |
| Residence hall exteriors | The photographer supplied the originals for Pyon-Chen, Cumberland, Easton, Centreville, Hagerstown, Prince Frederick and Oakland halls directly to TerpSpace. The [hall photos](../public/hall-photos/) are optimized WebP copies. Johnson-Whittle uses a reprojected Mapillary panorama by geocruizer under CC BY-SA 4.0. Keep the photographer and license credits in the public notices. |
| Sixteen representative rooms | [Public dimensions](../src/data/public-halls.json) contain factual measurements for one single and double per hall. The planner reconstructs walls, closets and openings in its own coordinate system. Numbered room mappings, source PDFs, traces and full catalogs stay private. |
| Product GLBs and previews | [Catalog source records](../furniture/products.json) identify the geometry, license, and relevant listing for each product. [Prompted cutouts](../furniture/prompts.json) document ImageGen inputs to TripoSR. Procedural assets use original geometry and textures or the CC0 oak finish listed below. Trimesh exports have no external resources. Blender renders the previews. Retailer photos and diagrams are used for visual review and kept out of distributed assets. |
| University furniture | Four original [scripted models](../scripts/furniture/umd.py) based on [measurements](PYON_CHEN_FURNITURE_SPECS.md), with a project-rendered chair thumbnail and original SVG silhouettes. Reference photos and diagrams are excluded. |
| Wood, floor and plaster | Adapted [Red Oak Veneer](https://polyhaven.com/a/red_oak_veneer), [Laminate Floor 03](https://polyhaven.com/a/laminate_floor_03) and [White Plaster 02](https://polyhaven.com/a/white_plaster_02) from Poly Haven. Plaster checksum matches the publisher. [CC0](https://polyhaven.com/license) allows redistribution without credit. |
| Campus photographs | [McKeldin Library Jan 2019 by Meihe Chen](https://commons.wikimedia.org/wiki/File:McKeldin_Library_Jan_2019.jpg) is square-cropped for a wall print. [McKeldin Mall sunset by Blacktupelo](https://commons.wikimedia.org/wiki/File:McKeldin_Mall_sunset_University_Maryland_College_Park.jpg) is resized and cropped for a laptop wallpaper and the daytime editor window. Keep the credits and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) for both photos and their adaptations. |
| Maryland flag and artwork | The [Maryland flag graphic](https://commons.wikimedia.org/wiki/File:Flag_of_Maryland.svg) is CC0. The Black-eyed Susan print is original TerpSpace artwork. The [1857 U.S. Coast Survey chart of the Chesapeake Bay](https://commons.wikimedia.org/wiki/File:1857_U.S._Coast_Survey_Chart_or_Map_of_the_Chesapeake_Bay_-_Geographicus_-_ChesapeakeBay2-uscs-1857.jpg) is public domain. [UMD logo rules](https://brand.umd.edu/visual-identity/logos) apply to any future university marks. |
| Graphics | The purple cube, interface icons and decor graphics are TerpSpace artwork. The After Hours poster and fictional evening courtyard are original ImageGen assets. The study notes screen is project artwork. The static social card uses the cube and rasterized [Geist](https://github.com/vercel/geist-font) lettering (OFL 1.1). |

[OpenAI terms](https://openai.com/policies/terms-of-use/) assign output rights to the user where permitted. Users must hold rights to inputs. The project records original generated inputs with no retailer photo inputs documented. This relies on those records and does not establish exclusive rights or clear third-party logos and designs. Replace any disputed product with the existing procedural model and an original thumbnail.

The actual converter runs locally. [TripoSR code](https://github.com/VAST-AI-Research/TripoSR) and [weights](https://huggingface.co/stabilityai/TripoSR) are MIT. No separate output restriction or reference-image license was found. Keep MIT notices if distributing the tools or weights. Neither ships here. No hosted conversion plan is involved.

## Withheld in private/assets

- [Resident Life](https://reslife.umd.edu/explore-halls/residence-halls/heritage-community) hall photos lack documented redistribution rights. The public hall cards use the separate sources listed above.
- Source or permission is unresolved for `maryland.png`, `quad.webp`, `prints.webp`, `knit.webp` and `oak-veneer-03.jpg`. Use text, original SVGs and CC0 oak. The previous bed, desk and dresser GLBs embedded that JPEG. Keep those originals and their renders private. Unused legacy thumbnails and spare floor maps are also archived.

## Software

Ship [credits and license texts](../public/THIRD-PARTY-NOTICES.txt) with the app. The locked nonoptional runtime packages and Next.js bundled notices cover MIT, ISC, BSD, 0BSD, Apache 2.0 and CC BY 4.0 browser data. Retain copyright, permission and attribution notices. Some npm archives omit license files. Fiber and maath use upstream texts, stats-gl uses its declared MIT terms and author credit. Recheck notices after dependency changes. Optional native Next.js and Sharp/libvips binaries stay server-side. Review platform licenses, including LGPL source obligations, before distributing server binaries or containers.
