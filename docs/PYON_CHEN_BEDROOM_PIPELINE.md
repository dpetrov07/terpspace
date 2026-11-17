# Pyon-Chen bedroom candidate pipeline

Updated 2026-11-16. **Room use is screened before catalog admission.** A close area match, RES/DRF-RR label, room number or matching footprint does not establish that a space is a student bedroom.

## Catalog correction

- **1207 is excluded**: counter/casework runs and sink indicate a kitchen-like service layout. The exact official use is unverified; the geometry remains an archived extraction experiment.
- **1148 is withheld as uncertain**: open allocation boundary, extensive glazing and unusual egress do not establish bedroom use. Its geometry remains an archived experiment.
- Explicit lounges, bathrooms and spaces with specialized equipment are excluded. The reviewed index also records 1102 (printed LOUNGE), 2123A (bathroom fixtures), and 2204 (appliance-bank/service warning).
- Ordinary closets and wardrobes do **not** disqualify a candidate. For 2123, the bathroom fixtures belong to separately numbered 2123A outside the main-room polygon.

The viewer now contains **12 likely-bedroom candidates**, not 12 officially verified bedroom assignments. Nine are new in this batch. Room-use evidence, warnings and source-overlay review state are visible. No single/double/triple/RA/accessibility classification is assigned.

The official [Pyon-Chen page](https://drf.umd.edu/facilities/residence-halls-communities/pyon-chen-hall) lists both residential and shared/service amenities. An [official UMD building description](https://umdrightnow.umd.edu/news-releases/university-of-maryland-dedicates-pyon-chen-residence-hall) mentions rooms with private bathrooms but does not map them to these room numbers. Neither source is an exact room-use inventory. An authorized inventory export would improve classification; none has been supplied.

## Nine additional candidates

| Room | Floor | Geometry / source | Traced sq. ft. | Reported area | Difference | Source-overlay review |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 1109 | 1 | New native-path selection; corner-column returns | 147.2821 | 146, printed label | +0.8782% | Reviewed |
| 1111 | 1 | New native-path selection; compact room and closet notch | 148.0666 | 147, printed label | +0.7255% | Reviewed |
| 2119 | 2 | New native-path selection; asymmetric closet fingers | 221.8710 | Unavailable | — | Reviewed |
| 2123 | 2 | New L-shaped main-room selection; separate bathroom excluded | 214.1019 | Unavailable | — | Reviewed |
| 2138 | 2 | Reused 2136 boundary; target opening overrides | 221.8096 | Unavailable | — | Pending |
| 3103 | 3 | Target-native match to 2103 | 148.0002 | Unavailable | — | Pending |
| 4136 | 4 | Target-native match to 2136 | 221.8096 | Unavailable | — | Pending |
| 5103 | 5 | Target-native match to 2103 | 148.0002 | Unavailable | — | Pending |
| 6142 | 6 | Target-native translated match to 2136 | 221.8096 | Unavailable | — | Pending |

New native selections were reviewed on the original source crops and colored overlays. Reused candidates passed target-vector checks, but their source-overlay review was deferred at the user's request. Final app/browser checks were also deferred. The earlier candidates 2136, 2103 and 1142 remain, bringing the catalog to 12.

No dimension was adjusted to match area. The 1109/1111 residuals are larger than the earlier study's examples and remain visible. Their selected finished faces, column/partition accounting and inventory rounding need independent confirmation. Do not copy the 146/147 or first-floor 1123 area to other floors. The user-reported 221 remains attached to 2136 only.

These cases cover compact rooms, corner-column returns, deeper rooms and a substantially concave main-room outline across all six floors. No unverified exterior-corner lounge was included merely to increase shape variety. 2123 is a likely main bedroom with an adjacent bathroom, not a verified occupancy/accessibility subtype.

## What became easier

`floor_plans/room_inventory.json` is a small reviewed source index, **not an official housing inventory**. It stores PDF checksums/calibrations, room numbers, trace/template references, independent room-use evidence, geometry review dates and pending overlay states.

`room_pipeline.py` reuses the existing vector converter and adds:

1. PDF/room-number lookup, source checksum and graphic scale-bar checks.
2. Reuse of an existing shape through a reviewed translation, checking the target PDF's native wall segments, jamb endpoints and leaf/window evidence. Use is never inherited from a template.
3. Remapping of native path/item IDs across PDFs and translation of selected coordinates. Room-specific areas are never inherited.
4. Explicit reviewed opening overrides when a common footprint has different opening evidence. For 2138, the strict check rejected literal reuse: target jamb/leaf coordinates differ by 0.06 PDF point. Its measured target coordinates are now recorded explicitly.
5. Automatic generation of the typed catalog imports and metadata. Adding an indexed room no longer requires editing the viewer or a TypeScript registry by hand.
6. A local HTML review sheet, JSON area report and colored source crops: green boundary, orange doors, blue windows, gray dashed allocation boundaries.

The viewer offers PDF selection, room-number selection, room-use evidence, a top-down extracted-footprint preview and the existing Three.js view. All 12 candidates now have separately generated illustrative furniture layouts; see [layout notes](PYON_CHEN_FURNITURE_LAYOUTS.md). Furnishing does not verify bedroom use or occupancy.

## Commands

From the repository root, using the existing optional PyMuPDF environment:

```bash
# Reviewed likely-bedroom candidates; --all also shows exclusions/uncertain spaces.
/tmp/umd-pdf-venv/bin/python scripts/room_pipeline.py list --all

# Choose an indexed PDF and room; generate its geometry, source overlay and catalog wiring.
/tmp/umd-pdf-venv/bin/python scripts/room_pipeline.py extract floor_plans/pyonchen3.pdf 3103

# Regenerate all likely-bedroom candidates and the combined local review sheet.
/tmp/umd-pdf-venv/bin/python scripts/room_pipeline.py build --review-dir /tmp/umd-bedroom-review
```

The review sheet is `/tmp/umd-bedroom-review/index.html`. Current batch artifacts are in `/tmp/umd-bedroom-study/review/`. They remain local; source PDF crops are not published as application assets.

For a **new, unindexed** room, export vectors with `plan_geometry.py inspect`. Record room-use evidence first. Then either select native boundary paths/openings for a distinct shape, or use a reviewed `template` plus `translationPdfPoints`. An unknown number does not trigger a guessed room or automatic bedroom classification. Mismatching vectors stop reuse; use a reviewed opening override or a separate trace. After reviewing evidence, record the geometry review date and actual overlay-review state. The build writes `src/data/generated/room-catalog.ts`; do not edit that generated file.

Excluded or uncertain entries never enter the residential catalog. Hard warning flags cover kitchens/counter-and-sink layouts, lounges, laundry, trash, bathrooms, mechanical and specialized fixtures. Ordinary closet and outside-adjacent-bathroom warnings are deliberately not blockers. These flags come from reviewed evidence, not automatic image recognition.

## Remaining manual work and limits

- Room-use screening and correct room-label association still require a person or reliable official room-use data. Outlined labels are not a searchable room database. RES/DRF-RR is insufficient on its own.
- Fresh shapes still require path selection, opening annotations and source-overlay review. Repeated geometry reduces that work but does not remove room-use review.
- The scale-bar check supports the supplied Pyon-Chen drawing format; a different document layout needs its calibration reviewed.
- Heights, wall assemblies, furniture assignment and bed settings remain unknown/placeholder unless separately sourced. Area agreement is not an exact-fit guarantee.
- Curved walls, interior holes, semantic fixture detection and automatic bedroom recognition are unsupported. No scraper, database, OCR dependency or generic CAD parser was added.

The next useful work is to finish the pending reviews and obtain independent room-use/area records before growing beyond likely candidates. This pipeline makes reviewed additions and repeated-shape reuse easier; it does not establish unattended, verified conversion of 50–100 bedrooms.
