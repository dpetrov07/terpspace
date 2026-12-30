# <img src="public/terpspace.svg" width="36" alt=""> TerpSpace

**Plan your UMD dorm room in 3D before move-in.**

[Open TerpSpace](https://terpspace.vercel.app/)

Will a mini fridge fit beside your desk? How much storage fits under a raised bed? Try different arrangements before you shop or pack.

TerpSpace includes one representative single and one double for each of eight University of Maryland residence halls. Each layout shows doors, windows, tables, stands and closets.

**Supported halls** — Centreville, Cumberland, Easton, Hagerstown, Johnson-Whittle, Oakland, Prince Frederick and Pyon-Chen.

![Furnished Pyon-Chen room from the homepage tour](public/dorm.webp)

*Pyon-Chen double, rendered for the homepage.*

## Explore a room

- Search for a hall, preview a room type and open it in the planner.
- Drag, rotate or duplicate furniture. Snapping and collision checks help keep furniture inside the room and clear of obstacles.
- Customize furniture, adjust bed height and switch between daylight and evening lighting.
- Inspect the layout from above, orbit it in perspective or walk through it with WASD and drag to look.
- Browse 137 products from retailers including IKEA, Target and Walmart. Check dimensions, prices and product links, then copy a shopping list.
- Select **Save Layout** and reopen your design under **My Rooms** in the same browser on the same device. No account required.

| University chair | Mini refrigerator | Microwave |
| --- | --- | --- |
| ![Chair](public/university-models/chair.png) | ![Fridge](public/product-thumbnails/target-whirlpool-wh31s1e.png) | ![Microwave](public/product-thumbnails/target-black-decker-50568401.png) |

## Run locally

Use Node.js 22 and npm. A WebGL 2 browser is required for interactive 3D.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build, run `npm run build` followed by `npm start`.

## Architecture

Built with Next.js App Router, React, TypeScript, Three.js, React Three Fiber and Drei.

- **Room data** — [The hall index](src/data/hall-index.json) powers browsing. The [static geometry route](src/app/geometry/[hall]/route.ts) serves one hall per request. [Room constructors](src/data/examples.ts) translate the public geometry into walls, openings and fixtures. [Layout generation](src/data/rooms.ts) fits the initial furnishings.
- **Editing** — [Editor state](src/components/editor/useRoomEditor.ts) owns the layout and undo history. [Placement rules](src/lib/furniture-placement.ts) and [snapping](src/lib/furniture-snapping.ts) operate in physical units independently of graphics settings.
- **Rendering** — [The viewer](src/components/RoomViewer.tsx) loads referenced GLB models and adapts graphics quality during interaction. The homepage uses a still image while the interactive tour loads.
- **Assets** — [The product catalog](src/data/product-catalog.json) maps dimensions and retailer links to local models and previews. The [university furniture generator](scripts/furniture/umd.py) builds four procedural models from measured parts and a local oak texture. Regeneration requires Python with NumPy, Pillow and trimesh.
