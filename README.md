# UMD Dorm Room Planner

Screened Pyon-Chen bedroom candidates in Next.js, React Three Fiber, and Three.js.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Select a source PDF and room number to compare likely-bedroom outlines. Use and occupancy remain unverified beyond the recorded plan evidence. Drag to orbit, right drag to pan, and scroll to zoom. Illustrative furniture is shown initially for all 12 candidates. Choose a one-set, mirrored or two-set example where the current checks permit it; those choices do not establish occupancy.

The reference model uses a reviewed PDF vector trace of room 2136, calibrated against the drawing's graphic scale bar. Its concave floor includes two partition notches. The traced area is approximately 221.81 sq. ft., compared with 221 supplied by the user and attributed to UMD Facilities; the reported value has not been independently retrieved. Area is a cross-check, not a calibration input. Occupancy, real heights, storage function, and room-specific furniture remain unconfirmed.

All scene distances are **meters**. Ordered interior-face walls define the floor polygon; bounds and area are derived. Openings use wall IDs and offsets along each wall. The shared renderer supports simple concave outlines. Amber patches mark apparent storage footprints; unknown partition heights are not extruded. Illustrative placements are in `src/data/pyon-chen-double.ts` (historical filename; occupancy is not asserted). They reference building-specific definitions in `src/data/furniture.ts`, which preserve original inches, metric dimensions, official sources, unknowns and conflicts. See [the furniture specifications](docs/PYON_CHEN_FURNITURE_SPECS.md); the desk discrepancy is unresolved.

The optional development tool uses PyMuPDF to export vector paths and generate room geometry from a small reviewed trace. It does not recognize rooms automatically. See [the extraction workflow](docs/FLOOR_PLAN_WORKFLOW.md) for setup and commands; the app needs no Python dependency.

See [plan notes](docs/PYON_CHEN_PLAN_NOTES.md) for the seven-sheet audit, repeated-footprint evidence, area labels and missing measurements. [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md) describes the development plan. Phase 1 remains in progress.

Checks: `npm run typecheck` and `npm run build`.

The [multi-room study](docs/PYON_CHEN_ROOM_STUDY.md) adds 2103, stepped 1142, L-shaped 1207 and end/corner 1148 using selected native PDF paths. Their geometry and notes live in `src/data/rooms.ts` and generated data; occupancy is unassigned. Conversion and rendering are shared, while path selection and source interpretation remain manual.

The current catalog contains 12 likely-bedroom candidates across floors 1–6. Kitchen-like 1207 and uncertain 1148 are archived geometry studies, not catalog bedrooms. See [the bedroom pipeline](docs/PYON_CHEN_BEDROOM_PIPELINE.md) for screening evidence, PDF/room commands, automatic catalog generation, area results and pending checks. Five reused candidates still need source-overlay review; final application checks were deferred.

See [illustrative furniture layout notes](docs/PYON_CHEN_FURNITURE_LAYOUTS.md) for shared templates, clearance assumptions and difficult shapes. Placements are generated separately from the room geometry; furniture editing and saving remain future work.
