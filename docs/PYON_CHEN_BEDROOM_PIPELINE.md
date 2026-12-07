# Pyon-Chen bedroom candidate pipeline

Updated 2026-12-07. **Room use is screened before catalog admission.** A close area match, RES/DRF-RR label, room number or matching footprint does not establish that a space is a student bedroom.

The current catalog has **271 plan-screened bedrooms**. The [complete Facilities coverage ledger](PYON_CHEN_COVERAGE.md) records all 446 spaces, including six attached bathrooms, 72 excluded spaces and 97 unresolved cases. Rooms 1115, 1121 and 1123 have first-floor traces; 1123 includes bathroom 1123A. The five `x217` lounges/common spaces retain source records and traces but are excluded from the selector. Counts in the historical pipeline sections below describe earlier stages.

Generated TypeScript room modules, the room catalog, template-derived traces, and the detailed coverage JSON are ignored by Git. Run `npm run generate:rooms` from a clean checkout to recreate them from the tracked PDFs, Facilities data, inventory, and hand-selected source traces. The command installs the pinned PyMuPDF requirement into `/tmp/umd-pdf-venv` if needed and produces no preview images. `npm run dev`, `npm run build`, and `npm run typecheck` generate the files automatically when the catalog or coverage JSON is missing. After changing an inventory entry or a source trace, run `npm run generate:rooms` explicitly. New hand-selected source traces need an exception in `.gitignore` so they remain tracked.

The earlier 158-room expansion matched target-native boundary, door, window and apparent wardrobe vectors within a recorded allowance of at most 2 PDF points for 20 floor-2 shapes; it retained target coordinates. Eight source/target pairs had different reported areas. They carry an explicit `allowAreaDifference` flag and are admitted only when the target trace differs by at most 2% from its own Facilities area. Upper-floor reuse still requires target-vector checks and a matching reported area. Use `room_pipeline.py build --no-preview` to regenerate without source images; source overlays remain pending manual review.

The latest 50 rooms use five additional hand-selected floor-2 traces (`2101`, `2102`, `2104`, `2144`, `2234`) and the same verified translation pipeline for `x101/x102/x104/x106/x108/x110/x144/x146/x234/x238` on floors 2–6. Floor-2 transfers use a recorded tolerance of at most 3 PDF points and retain target-native coordinates; upper-floor copies were checked separately. Each new trace contains one exterior window, one door and one apparent wardrobe, so the existing layout fitter and editor apply. The `x101` native outline differs from Facilities by +2.06% and includes a documented 0.34-PDF-point corner closure. All new overlays and official use assignments await manual review. The ledger now records 22 plan-reviewed exclusions, including bathroom and auxiliary compartments that should not appear in the bedroom selector.

Wardrobe update: base traces 1109, 1111, 1142, 2103, 2119 and 2123 now include plan-bounded apparent wardrobe footprints and front directions. Existing template reuse carries them to matching floors; all 58 catalog candidates now have fixed storage fixtures. The 2136 fixture footprint was already present. Cabinet bodies, doors and handles are schematic, with an approximate 72-inch height. Floor-plan recess evidence supports their placement, while exact storage use and cabinet construction remain unverified. Furniture collision uses these fixtures.

## Facilities area reference

`floor_plans/pyon-chen-facilities-areas.json` contains all 446 user-supplied UMD Facilities room-number/area records: 3 zero-prefix, 64 first-floor, 75 second-floor, and 76 each on floors 3–6. Room numbers are strings, preserving `0103`, `1102A`, and similar suffixes. Floors 3–6 were expanded from the supplied floor-2 pattern, with the additional 19 sq. ft. `x115` rooms. All records say `900 RESIDENTIAL`, which is an administrative classification, not a bedroom assignment. The `x239` rooms carry the Director organization assignment. The underlying Facilities source and area convention were not independently inspected.

The pipeline attaches each indexed room's own reported area to its trace before conversion. The area comparison is a diagnostic; vectors and calibration remain unchanged. For template reuse, a different reported area stops the copy unless the target has an explicit exception flag and its converted area passes the 2% check. Equal area is only a candidate: target-PDF walls, openings, attached-space vectors and independent room-use checks still apply. `areas ROOM` lists same-suffix/equal-area candidates; `areas` shows unusually small or large spaces and reviewed non-bedroom cases. All 18 records under 40 sq. ft. now have plan-use reviews; `2204` is a 221 sq. ft. service-warning case that size alone would miss.

All 58 likely-bedroom catalog traces have a matching Facilities record. Their signed main-room differences range from −0.80% (`x139`) to +0.88% (`1109`). The five `x123` main rooms compare 214.10 traced against 214 reported (+0.05%). Their separately numbered `x123A` bathrooms compare 101.04 traced against 78 reported (+29.54%). The source overlay places the selected bathroom boundary on drawn finished faces, but the Facilities area convention or allocation remains unresolved; geometry was not fitted to area. A close main-room area match does not verify a bedroom assignment or physical measurement.

## Auxiliary-space review and attached bathrooms

The index now records every sub-40-sq.-ft. entry with the plan evidence and any supported connection. `1102A` (11 sq. ft.) is labeled lounge service beside 1102 and excluded. The four `x115` records (19 sq. ft.) sit in repeated TE/CU service clusters and are excluded. The five `x202A` rooms (19 sq. ft.) open toward large, unclassified `x202` spaces; they and the five `x239` rooms (37 sq. ft., separate corridor/service-edge doors beside TE rooms) remain uncertain and outside the selector. `1235D/F/G` (19/24/16 sq. ft.) are in the 1235 suite cluster, but their exclusive parent rooms are unresolved. These are review findings, not occupancy assignments.

Plan doors connect bathrooms `1123A`, `2123A`, `3123A`, `4123A`, `5123A`, and `6123A` directly to their same-floor `x123` main rooms. All six main rooms render each numbered bathroom alongside the bedroom floor with drawn walls, a shared connecting door, and schematic sink/vanity, shower and toilet symbols. Their area records remain separate. The 1123A trace follows the first-floor plan; its Facilities area basis remains unresolved. Ordinary closet recesses remain in the main-room outline; plan-bounded apparent wardrobe fixtures are rendered in 3D at an approximate height. `1235C` has bathroom-like fixtures, but its parent connection still needs review.

## Catalog correction

- **1207 is excluded**: counter/casework runs and sink indicate a kitchen-like service layout. The exact official use is unverified; the geometry remains an archived extraction experiment.
- **1148 is withheld as uncertain**: open allocation boundary, extensive glazing and unusual egress do not establish bedroom use. Its geometry remains an archived experiment.
- Standalone lounges, kitchens and service rooms are excluded. The `x123A` bathrooms are attached to parent models but never appear as separate selector choices.
- Ordinary closets and wardrobes do **not** disqualify a candidate. The `x123A` bathroom fixtures lie outside their main-room polygons.

The viewer now contains **58 likely-bedroom candidates**: three on floor 1 and eleven on each floor 2–6. They are not officially verified bedroom assignments. Room-use evidence, warnings and source-overlay review state are available in the room details. Default furniture counts use apparent wardrobe count as an assumption; no official single/double/triple/RA/accessibility classification is assigned.

The official [Pyon-Chen page](https://drf.umd.edu/facilities/residence-halls-communities/pyon-chen-hall) lists both residential and shared/service amenities. An [official UMD building description](https://umdrightnow.umd.edu/news-releases/university-of-maryland-dedicates-pyon-chen-residence-hall) mentions rooms with private bathrooms but does not map them to these room numbers. Neither source nor the supplied Facilities area list is an exact room-use inventory.

## Earlier nine-candidate batch

| Room | Floor | Geometry / source | Traced sq. ft. | Reported area | Difference | Source-overlay review |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 1109 | 1 | New native-path selection; corner-column returns | 147.2821 | 146, printed label | +0.8782% | Reviewed |
| 1111 | 1 | New native-path selection; compact room and closet notch | 148.0666 | 147, printed label | +0.7255% | Reviewed |
| 2119 | 2 | New native-path selection; asymmetric closet fingers | 221.8710 | 221, Facilities | +0.39% | Reviewed |
| 2123 | 2 | New L-shaped main-room selection; separately numbered bathroom attached to model | 214.1019 | 214, Facilities | +0.05% | Reviewed |
| 2138 | 2 | Reused 2136 boundary; target opening overrides | 221.8096 | 221, Facilities | +0.37% | Pending |
| 3103 | 3 | Target-native match to 2103 | 148.0002 | 147, Facilities | +0.68% | Pending |
| 4136 | 4 | Target-native match to 2136 | 221.8096 | 221, Facilities | +0.37% | Pending |
| 5103 | 5 | Target-native match to 2103 | 148.0002 | 147, Facilities | +0.68% | Pending |
| 6142 | 6 | Target-native translated match to 2136 | 221.8096 | 221, Facilities | +0.37% | Pending |

New native selections were reviewed on the original source crops and colored overlays. The earlier candidates 2136, 2103 and 1142 remain; four newly reviewed `x123`/`x123A` pairs brought the catalog to 16 before the current expansion.

## Current template expansion

The current batch adds **22 models**, yielding seven repeated main-room patterns on each floor 2–6: `x103`, `x119`, `x123` with attached `x123A`, `x136`, `x138`, `x142`, and `x231`. Added room numbers are 4103, 6103; 3119, 4119, 5119, 6119; 3136, 5136, 6136; 3138, 4138, 5138, 6138; 2142, 3142, 4142, 5142; and 2231, 3231, 4231, 5231, 6231. Each reuse passed target-native boundary and opening checks and compared its independently traced area with its own Facilities record. Main-room differences for this batch are under 1%.

The `x231` outer boundary matches translated 2136, but literal openings failed: the target door and window jambs and leaf symbol differ. Explicit target coordinates, checked against target PDF vectors, are recorded as `openingOverrides`. The 2231 and 2142 source overlays were inspected; **25 catalog overlays remain pending**. Room-use labels and assignments still need independent confirmation. The 446 Facilities entries do not state how many are actual bedrooms, so 38/446 is **not** a bedroom coverage percentage.

## Additional vector-derived families

Twenty more upper-floor candidates were added as `x134`, `x137`, `x139` and `x140` on floors 2–6. Each family has its own floor-2 base trace because its width, partition geometry or opening coordinates differ from 2136; `x137` and `x139` use a mirrored coordinate axis. Native PDF wall segments, jamb endpoints and opening symbols were checked before each floor copy. Traced main-room areas differ from their own Facilities values by −0.80% to +0.24%. All 20 source overlays and room-use assignments still need independent review; no UI screenshot or visual app check was made. Current pending overlay count is **45**. The 446 Facilities entries remain a mixed-use reference, not a bedroom coverage denominator.

No dimension was adjusted to match area. The 1109/1111 residuals are larger than the earlier study's examples and remain visible. Their selected finished faces, column/partition accounting and inventory rounding need independent confirmation. Each floor now uses its own Facilities record; equal reported values do not prove equal geometry.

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

The viewer offers a floor selector, modeled room-number selector, top-down footprint preview and the existing Three.js view. Other Facilities numbers appear in a collapsed unavailable list; they are not presumed bedrooms. The `x123` models include their connected bathrooms; only the main room receives illustrative furniture. Furnishing does not verify bedroom use or occupancy.

## Commands

From the repository root, using the existing optional PyMuPDF environment:

```bash
# Reviewed likely-bedroom candidates; --all also shows exclusions/uncertain spaces.
/tmp/umd-pdf-venv/bin/python scripts/room_pipeline.py list --all

# Inspect area-based review flags or same-suffix/equal-area template candidates.
python3 scripts/room_pipeline.py areas
python3 scripts/room_pipeline.py areas 2136

# Choose an indexed PDF and room; generate its geometry, source overlay and catalog wiring.
/tmp/umd-pdf-venv/bin/python scripts/room_pipeline.py extract floor_plans/pyonchen3.pdf 3103

# Regenerate all likely-bedroom candidates and the combined local review sheet.
/tmp/umd-pdf-venv/bin/python scripts/room_pipeline.py build --review-dir /tmp/umd-bedroom-review
```

The review sheet is `/tmp/umd-bedroom-review/index.html`. Current batch artifacts are in `/tmp/umd-bedroom-study/review/`. They remain local; source PDF crops are not published as application assets.

For a **new, unindexed** room, export vectors with `plan_geometry.py inspect`. Record room-use evidence first. Then either select native boundary paths/openings for a distinct shape, or use a reviewed `template` plus `translationPdfPoints`. An unknown number does not trigger a guessed room or automatic bedroom classification. Mismatching vectors stop reuse; use a reviewed opening override or a separate trace. After reviewing evidence, record the geometry review date and actual overlay-review state. The build writes `src/data/generated/room-catalog.ts`; do not edit that generated file.

An attached room requires its own numbered area record, a drawn door to the parent, a reviewed boundary and named fixture symbols in the parent trace's `attachedSpaces`. The converter uses the parent's PDF scale and coordinate origin for both polygons, leaving their areas separate. Template reuse requires an explicit `attachedRooms` map in the target index entry and checks the listed wall, shared-door and fixture vectors on the target PDF. A missing mapping or changed vector stops reuse. Review the target labels and colored overlay before marking its overlay reviewed; do not infer a parent from a suffix or size alone.

Excluded, uncertain and attached-auxiliary entries never become standalone selector choices. A bathroom may appear inside a reviewed parent model when a plan door establishes the connection. Hard warning flags cover kitchens/counter-and-sink layouts, lounges, laundry, trash, standalone bathrooms, mechanical and specialized fixtures. Ordinary closets and attached bathrooms are not bedroom blockers. These flags come from reviewed evidence, not automatic image recognition.

## Remaining manual work and limits

- Room-use screening and correct room-label association still require a person or reliable official room-use data. Outlined labels are not a searchable room database. RES/DRF-RR is insufficient on its own.
- Fresh shapes still require path selection, opening annotations and source-overlay review. Repeated geometry reduces that work but does not remove room-use review.
- The scale-bar check supports the supplied Pyon-Chen drawing format; a different document layout needs its calibration reviewed.
- Heights, wall assemblies, furniture assignment and bed settings remain unknown/placeholder unless separately sourced. Area agreement is not an exact-fit guarantee.
- Curved walls, interior holes, semantic fixture detection and automatic bedroom recognition are unsupported. No scraper, database, OCR dependency or generic CAD parser was added.

The next coverage step is to trace representative bedroom shapes that still have no model, then repeat each on floors 3–6 when the target label, use, walls and openings support it. Pending overlays and the `x123A` 101.04-versus-78-sq.-ft. discrepancy remain open. The latter needs the Facilities area convention or allocation clarified; keep the drawn boundary until then. This pipeline does not establish unattended conversion of every residence.
