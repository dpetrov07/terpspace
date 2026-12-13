# UMD Room Planner — current roadmap

Updated 2026-12-07. The repository code and reviewed source data are authoritative; this file tracks current priorities rather than change history.

The technical rationale lives in [Pyon-Chen lessons](docs/PYON_CHEN_LESSONS.md), [room conventions](docs/ROOM_MODEL_CONVENTIONS.md), and the [building pipeline](docs/BUILDING_PIPELINE.md).

## Current state

- Pyon-Chen is the stable baseline: 271 plan-screened bedrooms in the catalog, 6 attached spaces, 72 exclusions, and 97 unresolved Facilities records. Its furniture layouts are illustrative because room-specific occupancy and furniture assignments are unavailable. Keep its reviewed inventory and traces intact; see [coverage](docs/PYON_CHEN_COVERAGE.md).
- The shared PDF converter, target-vector checks, room schema, renderer, and furniture fitter work for Pyon-Chen. A new building can use `scripts/building_pipeline.py` with a small JSON config and reviewed inventory. See the [building workflow](docs/BUILDING_PIPELINE.md).
- Johnson-Whittle has eight floor PDFs and 568 supplied Facilities records. PDF vector glyphs identify all 89 distinct room labels on each floor 2–6. An automated architectural screen generates 240 selectable likely-bedroom models across floors 2–6 (48 per floor) from labeled enclosures with one PDF-supported door and window. Entry-side closet partitions are now separated from the outer floor loop, with continuous floors and plan-backed wardrobe footprints. Occupancy and exact closet construction still need source review; this is a provisional catalog.
- The opt-in family matcher compares layouts across translation, rotation, and reflection while retaining target IDs and door handedness. The provisional Johnson-Whittle catalog has 10 shared families after closet partitions are distinguished; raw PDF-derived geometries remain separate for correction.

## Major milestones

- Pyon-Chen progressed from individual vector traces to a 271-room catalog with reviewed use decisions, shared room families, attached bathrooms, and complete illustrative furniture defaults. User classification removed five `x217` lounges that looked residential in Facilities data.
- The reusable discovery pass accounts for each Johnson-Whittle Facilities ID and visible plan enclosure, including missing labels and unclosed spaces. The first provisional batch now covers repeated bedrooms on floors 2–6; uncertain spaces remain outside the selector.

## Major unresolved issues

1. Johnson-Whittle discovery has 259 Facilities IDs without a closed PDF region and ten suite suffixes (`0132B–F`, `1214B–F`) without exact label matches. Of these, 45 bedroom-sized residential records repeat in nine room positions (`x106`, `x108`, `x110`, `x117`, `x126`, `x139`, `x211`, `x220`, `x255`). Wider automatic gap bridging merged adjacent spaces, so these need targeted source-face recovery rather than blind admission.
2. The supplied Johnson-Whittle row areas total 116,303 sq. ft.; its pasted footer says 116,282. Use individual records only as cross-checks, never to fit geometry.
3. Pyon-Chen has 97 unresolved Facilities records and 258 pending source overlays. Its `x123A` bathroom area differs from Facilities, and exact occupancy remains unverified. The user considers its current catalog sufficiently complete; do not reopen it for Johnson-Whittle work.
4. The Johnson-Whittle catalog is provisional. Wardrobe pockets are inferred from PDF lines; exact closet construction and room-specific occupancy remain unverified. The user reviewed 3105 as a non-bedroom: it has no closets and an abnormal shape, despite its Facilities residential code.

## Next steps

1. Review one representative of the large Johnson-Whittle family (2235), focusing on finished faces, closet features, and door handedness. Save corrections under `floor_plans/johnson-whittle/reviewed/` so regeneration retains them.
2. Recover the nine repeated unclosed bedroom positions from floor 2 source vectors, then apply corrected families to matching floors. Keep suite suffixes and other unusual spaces in the review queue until their use and boundary are clear.
3. Add sourced occupancy when available, and refine single/double assignments and closet footprints without changing Pyon-Chen. Use targeted geometry and TypeScript checks; reserve broader validation for a major milestone.
