# A small, repeatable floor-plan extraction workflow

The workflow is **screen room use and connections → inspect/select → review a trace → generate data → cross-check**. Start with [the screened bedroom pipeline](PYON_CHEN_BEDROOM_PIPELINE.md) and `room_pipeline.py` for PDF/room lookup, template checks and automatic catalog wiring. 1207 and 1148 are archived geometry experiments and are not bedroom catalog examples. PyMuPDF reads PDF geometry; a person identifies wall faces, openings, fixtures, connections and room labels. There is no automatic room recognizer, OCR pipeline or general PDF parser in this project.

## 1. Set up the optional extraction tool

From the repository root:

```bash
python3 -m venv /tmp/umd-pdf-venv
/tmp/umd-pdf-venv/bin/pip install -r scripts/requirements-plans.txt
```

This is independent of `npm install`; the app consumes generated metric data and does not need Python or PyMuPDF.

## 2. Inspect a page, then a room crop

```bash
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py inspect floor_plans/pyonchen2.pdf --out /tmp/pyonchen2
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py inspect floor_plans/pyonchen2.pdf --crop 988 340 1086 398 --out /tmp/room2136
```

Each command writes a PNG reference and JSON vector paths. All exported coordinates use **displayed PDF points**, top-left origin, x right, y down; the library's page rotation matrix is applied before export. Crop coordinates use that same system. The path listing includes nearby curves and rectangles as evidence. `--min-length` filters short path bounds, not semantic objects; use a smaller value for small details. Outlined room-number and area glyphs will also appear as paths.

Render and read the full page first: identify room labels, title/drawing date, scale bar, door swing and likely fixtures. Do not infer occupancy from size or the count of objects in an illustrative 3D layout.

## 3. Prefer a reviewed path selection for additional rooms

Four study rooms now use `boundaryPaths`, which references native PDF path IDs rather than manually entered wall coordinates. Inspect an exported crop, select the finished wall-face paths, then run the same converter. See `floor_plans/traces/pyon-chen-2103.json` for a compact case and `pyon-chen-1148.json` for the harder end/corner case.

- An integer selects a straight path. An object can specify `path`, selected `items`, a stable `id`, `heightUnknown`, or `kind: "interior"`/`"allocation"`.
- `boundaryBridges` explicitly close reviewed door/window gaps, hidden wall spans or small finish-line joins. They are not automatically guessed.
- The tool splits intersections, trims dangling overruns, requires a single simple closed loop and orders it consistently. It does not recognize rooms or decide which line represents a wall.
- Opening `spanPath` reads a single native line directly; explicit `span` coordinates remain supported. `leaf.openAngleDegrees: -90` represents an outward swing. Review hinge direction against the source symbol.
- Allocation boundaries contribute to area but render without a physical wall. Unknown partition heights use the room-height visualization placeholder.
- Interior walls render as opaque, capped 5-inch solids by default; paired closet faces are filled into one solid partition. Shared attached-space walls and closet returns are detected automatically. Mark any ambiguous interior path `kind: "interior"` so it stays thick when regenerated; reserve thin construction for an explicitly intended fixture such as shower glass.
- If `origin` is omitted, the converter centers the envelope. `wallThicknessInches` is a visualization fallback, not an extracted measurement; mark it as a placeholder.
- Source SHA-256, page rotation, scale bar, reported-area provenance and interpretation notes remain required. Path IDs/items are meaningful only for that checksummed PDF.

The original `boundary` coordinate format is still supported for the 2136 reference and explicit exceptions. Neither format eliminates manual source interpretation. All four new overlays were reviewed; see [the study results](PYON_CHEN_ROOM_STUDY.md).

## 4. Coordinate traces and source review

Copy `floor_plans/traces/pyon-chen-2136.json` to a new trace and replace the source evidence:

- Record PDF path, SHA-256 (`shasum -a 256 <file>`), page, drawing/date, observed room label and coordinate convention.
- Select two graphic scale-bar endpoints and the labeled feet between them. Check intermediate ticks and the nominal printed scale. Recalibrate each different sheet. Neither pixel resolution nor reported area belongs in the calibration.
- Select **one consistent finished interior face**, rather than mixing centerlines, outer faces, finish lines and stroke edges. Save the selected endpoints in `boundary`; each vertex names the outgoing `wallId`. Close the loop without repeating the first vertex. Include material projections when supported by the drawing.
- Record a convenient origin and orthonormal `axes` mapping PDF x/y into model x/z. The resulting wall loop must have positive signed x/z area (interior on the left of each directed segment).
- Record drawn wall-face separations as `thicknessPoints`, with interpretation documented. Use `heightUnknown: true` to avoid extruding an unknown partition. The enclosing wall height is still a clearly labeled visualization placeholder until verified.
- For each opening, save its wall ID and two span endpoints. Separate **wall gap, inner window symbol span, door leaf and hinge** where the drawing distinguishes them. Put unsupported vertical dimensions in the explicit `bottomInches`/`heightInches` placeholder fields; do not call them measured.
- Optional fixture rectangles are inferred footprints only. Omit ambiguous features rather than silently turning them into verified storage or furniture.
- For a separately numbered attached space, record its own `attachedSpaces` boundary and named fixture symbol rectangles in the parent trace only after a door establishes the connection. Use the same scale and origin as the parent. Keep the two reported areas separate; trace the selected faces even if the reported areas disagree. Shared walls and doors should be drawn once. Mark schematic fixture appearance and unknown vertical dimensions.
- Optional `reportedArea` carries square feet, provenance, reference and area-basis notes. Distinguish a PDF label, a directly retrieved official record and a user-reported value. Do not mark an inaccessible official record independently verified.

The existing trace is an example, not a universal default: changing the PDF/room requires reviewing every coordinate, opening, fixture, placeholder and reported-area entry. A trace is the small remaining manual step; the renderer needs no room-specific geometry code.

## 5. Generate metric geometry and visually review the overlay

```bash
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py convert floor_plans/traces/pyon-chen-2136.json --out src/data/generated/pyon-chen-2136.ts --preview /tmp/room2136-traced.png
```

The converter checks the PDF checksum, winding and opening spans, calculates meters from the independent scale bar, and writes a typed geometry module. Review the green overlay against the source drawing before accepting the trace. A successful conversion is not a guarantee that the chosen wall face or room label is correct.

Keep illustrative furniture and provenance in the small room definition. It attaches the generated walls/openings/fixtures and a default layout; an empty layout is valid. Use the shared renderer for rectangular or concave simple polygons. Avoid editing generated coordinates directly: fix the trace and regenerate.

## 6. Cross-check reported square footage

The converter prints outer-envelope area, traced polygon area and optional signed differences in sq. ft. and percent. The application computes area from the same walls it renders.

Always state the basis: the current 2136 trace includes apparent storage areas and excludes only drawn partition material. Its 221.81 sq. ft. differs from the room-specific user-supplied Facilities 221 by +0.81 (+0.37%). The old rounded rectangle was 222.19; its agreement was not proof of correct geometry. The original Facilities export and area convention have not been independently inspected.

When the difference is unexpected, inspect calibration, selected faces, concave cutouts, columns, the document date and whether reported area includes partitions/storage. Keep unresolved differences visible. **Never stretch a room, adjust one wall, remove inferred storage area or recalibrate to make the reported area match.** An equal area can describe many different shapes.

First-floor labels are manually readable but not extractable as ordinary text. Sample values are recorded in `floor_plans/traces/pyon-chen-area-labels.csv`. The 446 user-supplied Facilities values are separately keyed by exact room number in `floor_plans/pyon-chen-facilities-areas.json`; the pipeline attaches each room's value to its trace. Keep PDF labels as independent evidence. Do not copy values between rooms or equate rooms solely by area. Run `python3 scripts/room_pipeline.py areas` to see unusually small/large spaces needing plan-use review, or `areas 2136` to see same-suffix/equal-area template candidates. These are review prompts, not bedroom classifications.

## 7. Reuse a footprint only with drawing evidence

```bash
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py compare /tmp/reviewed-footprint-group.json
```

Create the group JSON from a **manually reviewed candidate list** with PDF/page and translations. The tool compares uninterrupted reference boundary segments at 0.01 displayed point precision. It deliberately omits the interrupted opening walls; review their ends and openings visually. It neither finds rooms nor checks occupancy, reflections, fixture equivalence or label placement. Check each sheet's calibration before treating a coordinate match as a size match.

Fifteen earlier selected repeated outlines pass. The `x123`/`x123A` group now also reuses reviewed main-room and bathroom geometry on floors 2–6 after checking target walls, door leaves and fixture vectors. Its `attachedRooms` mapping is explicit for each target floor; geometry reuse does not inherit room-use review. A reported-area mismatch stops template copying for review; equal reported area still requires target-PDF evidence. Similar outlines with different face spans remain separate; the path-selection study does not automatically map every room number.

## 8. Verify proportionally

- Inspect the overlay and final 3D view for floor shape, openings and orientation.
- Check loop closure, polygon area, opening offsets, the door leaf's inward direction and illustrative footprint bounds after geometry changes.
- Run `npm run typecheck` and `npm run build`.
- Update the plan notes and roadmap with source confidence and unresolved measurements. A vector-derived coordinate is still a scale-based estimate until independently verified.

Regenerate the new study cases from the repository root:

```bash
for room in 2103 1142 1207 1148; do
  /tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py convert floor_plans/traces/pyon-chen-$room.json --out src/data/generated/pyon-chen-$room.ts --preview /tmp/room-$room.png
done
```

The catalog is now generated from `floor_plans/room_inventory.json`. A new residential candidate needs independent use evidence plus a reviewed trace or checked template; no hand-written registry or mesh code is needed. Excluded and uncertain spaces are withheld. For this study, browser verification was skipped at the user's request; source overlays and focused geometry/build checks were completed.
