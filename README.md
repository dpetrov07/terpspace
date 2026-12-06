# DormPlanner

A Next.js room planner with 208 plan-screened Pyon-Chen bedroom candidates. Students can select a modeled room, inspect its 3D layout, move and rotate furniture, add or remove pieces, and save a layout in localStorage. Room use, occupancy, some vertical measurements, and some furniture assignments remain unverified; the model is for planning, not a survey.

```bash
npm install
npm run dev
```

## Code map

- `src/app/page.tsx` selects a residence hall, floor, and room. `src/app/rooms/page.tsx` mounts the editor.
- `src/components/editor/` contains the editor controls and state, including version 1 localStorage loading and saving. Saved keys remain `umd-room-layout:v1:<roomId>`.
- `src/components/RoomViewer.tsx` handles the canvas and drag interaction. `src/components/room/` contains camera framing, walls, floors, openings, closets, bathroom fixtures, and individual furniture meshes.
- `src/data/room.ts` and `src/lib/furniture-placement.ts` define shared room data and placement checks. `src/data/rooms.ts` and `src/data/furniture.ts` register building catalogs. Pyon-Chen's room assembly, furniture sources, and illustrative layout templates live in `src/data/buildings/pyon-chen/`.
- `floor_plans/room_inventory.json`, the original PDFs, Facilities areas, and reviewed traces are the source evidence. Generated room geometry and the catalog under `src/data/generated/` are ignored by Git and recreated by the pipeline.

Scene distances are meters. Walls form an ordered polygon; openings refer to wall IDs and offsets. Furniture placements use stable room and furniture IDs. The current 100-room approximate shared-template set and all raw PDF-derived traces are preserved by the catalog generator. See [geometry consistency](docs/PYON_CHEN_GEOMETRY_CONSISTENCY.md) and [coverage](docs/PYON_CHEN_COVERAGE.md).

## Room generation

`plan_geometry.py` converts reviewed PDF traces and `room_template.py` matches translated traces against target vectors. `room_pipeline.py` is the Pyon-Chen catalog adapter: it applies that hall's use screening, Facilities area checks, shared approximate templates, and catalog output. `coverage_report.py` rebuilds the coverage ledger, and `room_consistency.py` reports repeated geometry. The app requires no Python at runtime.

```bash
npm run generate:rooms
npm run typecheck
npm run build
```

For a new hall, add its reviewed source inventory and traces, a building-specific catalog module and furniture definitions, then register that catalog in `src/data/rooms.ts` and `src/data/furniture.ts`. The renderer, camera, editor, and placement checks consume the shared `Room` data shape. The PDF workflow still requires human selection and review of source geometry. See [floor-plan workflow](docs/FLOOR_PLAN_WORKFLOW.md) and [roadmap](PROJECT_ROADMAP.md).
