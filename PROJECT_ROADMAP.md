# UMD Room Planner — current roadmap

Updated 2026-12-07. The repository code and reviewed source data are authoritative; this file tracks current priorities rather than change history.

## Current state

- Pyon-Chen is the stable baseline: 271 plan-screened bedrooms in the catalog, 6 attached spaces, 72 exclusions, and 97 unresolved Facilities records. Its furniture layouts are illustrative because room-specific occupancy and furniture assignments are unavailable. Keep its reviewed inventory and traces intact; see [coverage](docs/PYON_CHEN_COVERAGE.md).
- The shared PDF converter, target-vector checks, room schema, renderer, and furniture fitter work for Pyon-Chen. A new building can use `scripts/building_pipeline.py` with a small JSON config and reviewed inventory. See the [building workflow](docs/BUILDING_PIPELINE.md).
- Johnson-Whittle has eight floor PDFs and 568 supplied Facilities records. PDF vector glyphs identify all 89 distinct room labels on each floor 2–6. Discovery proposes 794 enclosures and 314 possible-bedroom review leads, including 72 labeled residential spaces whose wall loops did not close. These are leads, not accepted bedrooms. No reviewed Johnson-Whittle bedroom or occupancy list is available, so it has no catalog yet.
- The opt-in family matcher compares reviewed layouts across translation, rotation, and reflection while retaining target IDs and door handedness. A draft for Johnson-Whittle 2235 and independent drafts for 2237/3235 suggest one family; their finished faces, use, and closets await review.

## Major unresolved issues

1. Johnson-Whittle discovery has 259 Facilities IDs without a closed PDF region and ten suite suffixes (`0132B–F`, `1214B–F`) without exact label matches. Keep them in the ledger and repair the representative floor before expanding families.
2. The supplied Johnson-Whittle row areas total 116,303 sq. ft.; its pasted footer says 116,282. Use individual records only as cross-checks, never to fit geometry.
3. Pyon-Chen has 97 unresolved Facilities records and 258 pending source overlays. Its `x123A` bathroom area differs from Facilities, and exact occupancy remains unverified. The user considers its current catalog sufficiently complete; do not reopen it for Johnson-Whittle work.
4. A second hall still needs a reviewed representative trace, inventory decisions, and a small app data adapter. Furniture quantities remain illustrative until occupancy data is supplied.

## Next steps

1. Review Johnson-Whittle room 2235 against its PDF, including use, interior faces, openings, closet and fixtures. Accept or correct its trace before catalog admission.
2. Use floor 2's ledger to repair recurring unclosed bedroom enclosures and suite suffix labels; carry the review decisions to repeated floors only where native vectors agree.
3. Add a reviewed Johnson-Whittle inventory and furniture source, then generate a small representative catalog and register it in the app. Keep distinct architectural variants separate.
4. At that milestone, run targeted geometry and TypeScript checks. Use a full build or catalog-wide audit only if a concrete risk calls for it.
