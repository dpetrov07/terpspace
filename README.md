# DormPlanner

A Next.js room planner with 271 plan-screened Pyon-Chen bedrooms and 240 provisionally screened Johnson-Whittle bedrooms. Students can select a modeled room, inspect its 3D layout, move and rotate furniture, add or remove pieces, and save a layout in localStorage. Johnson-Whittle room use, closets, occupancy, vertical measurements, and furniture assignments still need source review; the model is for planning, not a survey.

```bash
npm install
npm run dev
```

## Code map

- `src/app/page.tsx` selects a residence hall, floor, and room. `src/app/rooms/page.tsx` mounts the editor.
- `src/components/editor/` contains the editor controls and state, including version 1 localStorage loading and saving. Saved keys remain `umd-room-layout:v1:<roomId>`.
- `src/components/RoomViewer.tsx` handles the canvas and drag interaction. `src/components/room/` contains camera framing, walls, floors, openings, closets, bathroom fixtures, and individual furniture meshes.
- `src/data/room.ts` and `src/lib/furniture-placement.ts` define shared room data and placement checks. `src/data/rooms.ts` and `src/data/furniture.ts` register building catalogs. Pyon-Chen's room assembly, furniture sources, and illustrative layout templates live in `src/data/buildings/pyon-chen/`.
- `src/data/products.ts` is the static shopping catalog. Each product has a stable ID, retailer link, listed dimensions, original thumbnail, and a model reference. Products share procedural base shapes in `src/components/room/ProductModel.tsx`; a licensed GLB can instead use a `/public` asset with `kind: "glb"`, its path, license, attribution, and representation type. GLBs load when placed and `useGLTF` caches shared paths. Keep retailer photos and unlicensed models out of the repository.
- `floor_plans/pyon-chen/inventory.json`, the original PDFs, Facilities areas, and reviewed traces are the source evidence. The pipeline publishes normalized, tracked catalogs under `public/room-data/`; temporary geometry under `src/data/generated/` is ignored and removed after publication.

Scene distances are meters. Walls form an ordered polygon; openings refer to wall IDs and offsets. Furniture placements use stable room and furniture IDs. Raw PDF-derived traces remain separate from generated data. See [Pyon-Chen coverage](docs/PYON_CHEN_COVERAGE.md).

Architectural and furniture decisions are summarized in [room conventions](docs/ROOM_MODEL_CONVENTIONS.md); [Pyon-Chen lessons](docs/PYON_CHEN_LESSONS.md) explain the discovery and classification mistakes to avoid.

## Room generation

`space_discovery.py` proposes plan spaces and reconciles vector-drawn room labels with Facilities records. `draft_trace.py` creates source-backed trace drafts for closed enclosures. `plan_geometry.py` converts reviewed PDF traces, and `room_template.py` checks translated traces against target vectors. `room_pipeline.py` builds the catalog with building configuration; `building_pipeline.py` runs discovery and any reviewed catalog generation together. `coverage_report.py` retains the Pyon-Chen coverage ledger. The app requires no Python at runtime.

Run `npm run generate:rooms` when Pyon-Chen source data changes; run `npm run generate:johnson` when Johnson-Whittle source data or screening changes. The committed production catalogs are required on a clean checkout; deployment builds do not run Python or PyMuPDF. Use `npm run typecheck` for relevant code changes. Reserve `npm run build` for major milestones or a specific build risk.

For a new hall, start with its PDF/Facilities config and the [building pipeline](docs/BUILDING_PIPELINE.md). Review a representative room family, keep durable corrections in overrides or reviewed traces, and add a building data module and furniture definitions when needed. The renderer, camera, editor, and placement checks consume the shared `Room` shape. See the [current roadmap](PROJECT_ROADMAP.md).
