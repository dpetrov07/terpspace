# DormPlanner

A Next.js room planner with 271 plan-screened Pyon-Chen bedroom candidates. Students can select a modeled room, inspect its 3D layout, move and rotate furniture, add or remove pieces, and save a layout in localStorage. Room use, occupancy, some vertical measurements, and some furniture assignments remain unverified; the model is for planning, not a survey.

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

Scene distances are meters. Walls form an ordered polygon; openings refer to wall IDs and offsets. Furniture placements use stable room and furniture IDs. Raw PDF-derived traces remain separate from generated data. See [Pyon-Chen coverage](docs/PYON_CHEN_COVERAGE.md).

## Room generation

`space_discovery.py` proposes plan spaces and reconciles vector-drawn room labels with Facilities records. `draft_trace.py` creates source-backed trace drafts for closed enclosures. `plan_geometry.py` converts reviewed PDF traces, and `room_template.py` checks translated traces against target vectors. `room_pipeline.py` builds the catalog with building configuration; `building_pipeline.py` runs discovery and any reviewed catalog generation together. `coverage_report.py` retains the Pyon-Chen coverage ledger. The app requires no Python at runtime.

Run `npm run generate:rooms` when Pyon-Chen source data changes or when setting up its ignored generated catalog from a clean checkout. Use `npm run typecheck` for relevant code changes. Reserve `npm run build` for major milestones or a specific build risk.

For a new hall, start with its PDF/Facilities config and the [building pipeline](docs/BUILDING_PIPELINE.md). After reviewing a representative room family, add its inventory and traces, then register a small building data module and furniture definitions. The renderer, camera, editor, and placement checks consume the shared `Room` shape. See the [current roadmap](PROJECT_ROADMAP.md).
