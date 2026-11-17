# UMD Dorm Room Planner

A Pyon-Chen room outline in Next.js, React Three Fiber, and Three.js.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Drag to orbit, right drag to pan, and scroll to zoom.

The current model uses a reviewed PDF vector trace of room 2136, calibrated against the drawing's graphic scale bar. Its concave floor includes two partition notches. The traced area is approximately 221.81 sq. ft., compared with 221 supplied by the user and attributed to UMD Facilities; the reported value has not been independently retrieved. Area is a cross-check, not a calibration input. Occupancy, real heights, storage function, and room-specific furniture remain unconfirmed.

All scene distances are **meters**. Ordered interior-face walls define the floor polygon; bounds and area are derived. Openings use wall IDs and offsets along each wall. The shared renderer supports simple concave outlines. Amber patches mark apparent storage footprints; unknown partition heights are not extruded. Illustrative furniture and sources are in `src/data/pyon-chen-double.ts` (historical filename; occupancy is not asserted).

The optional development tool uses PyMuPDF to export vector paths and generate room geometry from a small reviewed trace. It does not recognize rooms automatically. See [the extraction workflow](docs/FLOOR_PLAN_WORKFLOW.md) for setup and commands; the app needs no Python dependency.

See [plan notes](docs/PYON_CHEN_PLAN_NOTES.md) for the seven-sheet audit, repeated-footprint evidence, area labels and missing measurements. [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md) describes the development plan. Phase 1 remains in progress.

Checks: `npm run typecheck` and `npm run build`.
