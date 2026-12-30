# TerpSpace

[Live application](https://terpspace.vercel.app/) · [Asset credits and licenses](public/THIRD-PARTY-NOTICES.txt)

TerpSpace lets University of Maryland students try a dorm layout before move-in. This standalone portfolio edition includes 16 representative single and double rooms across eight residence halls. The layouts illustrate typical spaces. Actual dimensions and furnishings can vary.

![Furnished Pyon-Chen room from the homepage tour](public/dorm.webp)

*Pyon-Chen double, rendered for the homepage.*

## Explore a room

- Search for a hall, preview a room type and open it in the planner.
- Drag, rotate or duplicate furniture. Snapping and collision checks help keep furniture inside the room and clear of obstacles.
- Customize furniture, adjust bed height and switch between daylight and evening lighting.
- Inspect the layout from above, orbit it in perspective or walk through it with WASD and drag to look.
- Browse 137 products by category or retailer, copy a shopping list and save layouts locally. Reopen them from **My Rooms**.

| University chair | Mini refrigerator | Microwave |
| --- | --- | --- |
| ![Chair](public/university-models/chair.png) | ![Fridge](public/product-thumbnails/target-whirlpool-wh31s1e.png) | ![Microwave](public/product-thumbnails/target-black-decker-50568401.png) |

## Run locally

Use Node.js 22 and npm. A WebGL 2 browser is required for interactive 3D.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build, run `npm run build` followed by `npm start`. Run `npm run typecheck` to check TypeScript independently.

## Architecture

Built with Next.js App Router, React, TypeScript, Three.js, React Three Fiber and Drei.

- **Room data** — [The hall index](src/data/hall-index.json) powers browsing. The [static geometry route](src/app/geometry/[hall]/route.ts) serves one hall per request. [Room constructors](src/data/examples.ts) translate the public geometry into walls, openings and fixtures. [Layout generation](src/data/rooms.ts) fits the initial furnishings.
- **Editing** — [Editor state](src/components/editor/useRoomEditor.ts) owns the layout and undo history. [Placement rules](src/lib/furniture-placement.ts) and [snapping](src/lib/furniture-snapping.ts) operate in physical units independently of graphics settings.
- **Rendering** — [The viewer](src/components/RoomViewer.tsx) loads referenced GLB models and adapts graphics quality during interaction. The homepage uses a still image while the interactive tour loads.
- **Assets** — [The product catalog](src/data/product-catalog.json) maps dimensions and retailer links to local models and previews. The [university furniture generator](scripts/furniture/umd.py) builds four procedural models from measured parts and a local oak texture. Optional regeneration requires Python with NumPy, Pillow and trimesh. Set `BLENDER_PYTHON` to a Python executable with Blender's `bpy` module, then run `python scripts/furniture/umd.py chair` to rebuild the chair and its preview.

## Credits

TerpSpace is an independent student project. Product models are approximations. The credits file lists third-party artwork, photographs and software notices. The hall directory features exterior photographs of all eight halls. The photographer supplied seven images directly to TerpSpace, and the project owner confirmed permission for public redistribution. The Johnson-Whittle photograph is adapted from a Mapillary panorama by geocruizer under CC BY-SA 4.0.
