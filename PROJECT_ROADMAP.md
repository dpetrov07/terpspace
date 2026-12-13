# UMD Room Planner — current roadmap

Updated 2026-12-12. The repository code and reviewed source data are authoritative; this file tracks current priorities rather than change history.

The technical rationale lives in [Pyon-Chen lessons](docs/PYON_CHEN_LESSONS.md), [room conventions](docs/ROOM_MODEL_CONVENTIONS.md), and the [building pipeline](docs/BUILDING_PIPELINE.md).

## Current state

- Pyon-Chen is the stable baseline: 271 plan-screened bedrooms in the catalog, 6 attached spaces, 72 exclusions, and 97 unresolved Facilities records. Its furniture layouts are illustrative because room-specific occupancy and furniture assignments are unavailable. Keep its reviewed inventory and traces intact; see [coverage](docs/PYON_CHEN_COVERAGE.md).
- The shared PDF converter, target-vector checks, room schema, renderer, and furniture fitter work for Pyon-Chen. A new building can use `scripts/building_pipeline.py` with a small JSON config and reviewed inventory. See the [building workflow](docs/BUILDING_PIPELINE.md).
- Johnson-Whittle has eight floor PDFs and 568 supplied Facilities records. PDF vector glyphs identify all 89 distinct room labels on each floor 2–6. The assisted catalog has 273 selectable bedrooms: 50 on each floor 2–6 plus 23 on floor 1. Reviewed x126 and x211 families fill the two confirmed gaps on each repeated floor; x211 includes its separately numbered bathroom. Entry-side closet partitions are now separated from the outer floor loop, with continuous floors and plan-backed wardrobe footprints. Occupancy and exact closet construction still need source review; this is a provisional catalog.
- The opt-in family matcher compares layouts across translation, rotation, and reflection while retaining target IDs and door handedness. The provisional Johnson-Whittle catalog has 23 compact canonical geometries; raw PDF-derived geometries remain separate for correction.

## Major milestones

- Pyon-Chen progressed from individual vector traces to a 271-room catalog with reviewed use decisions, shared room families, attached bathrooms, and complete illustrative furniture defaults. User classification removed five `x217` lounges that looked residential in Facilities data.
- The reusable discovery pass accounts for each Johnson-Whittle Facilities ID and visible plan enclosure, including missing labels and unclosed spaces. The first provisional batch now covers repeated bedrooms on floors 2–6; uncertain spaces remain outside the selector.

## Major unresolved issues

1. Johnson-Whittle discovery has 259 Facilities IDs without a closed PDF region and ten suite suffixes (`0132B–F`, `1214B–F`) without exact label matches. The repeated x126 and x211 rooms now use reviewed canonical sources; user-reviewed x106, x108, x110, x117, x139, x220, and x255 are excluded. Floor-1 rooms 1211, 1213, 1218, 1230–1246, 1250, 1251, and 1253 are now selectable; the remaining unusual spaces stay in the review queue.
2. The supplied Johnson-Whittle row areas total 116,303 sq. ft.; its pasted footer says 116,282. Use individual records only as cross-checks, never to fit geometry.
3. Pyon-Chen has 97 unresolved Facilities records and 258 pending source overlays. Its `x123A` bathroom area differs from Facilities, and exact occupancy remains unverified. The user considers its current catalog sufficiently complete; do not reopen it for Johnson-Whittle work.
4. The Johnson-Whittle catalog is provisional. Wardrobe pockets are inferred from PDF lines; exact closet construction and room-specific occupancy remain unverified. x211A traces about 103 sq. ft. against 75 Facilities sq. ft.; its boundary and door swing merit source review. The user reviewed 3105 as a non-bedroom.

## Next steps

1. Review one representative of the large Johnson-Whittle family (2235), focusing on finished faces, closet features, and door handedness. Save corrections under `floor_plans/johnson-whittle/reviewed/` so regeneration retains them.
2. Review first-floor 1112, 1207, 1214A/B, and 1117A, whose enclosure, entrance, or use remains unresolved. Review the x211A bathroom boundary. Floors 0 and 7 have no supported bedroom candidates in the cached ledger.
3. Add sourced occupancy when available, and refine single/double assignments and closet footprints without changing Pyon-Chen. Use targeted geometry and TypeScript checks; reserve broader validation for a major milestone.
