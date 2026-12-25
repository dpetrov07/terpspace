# Adding a residence hall

Use the same PyMuPDF extraction code for each hall. Keep each hall in the Git-ignored `floor_plans/<building-id>/` directory with `building.json`, `facilities.json`, `reviews.json`, `pdfs/`, and canonical or exceptional `reviewed/` traces. Ignored `generated/` holds ledgers, drafts, translated and automatic traces, model caches, and review queues. Pyon-Chen keeps its legacy `inventory.json` and `discovery-rules.json`. Do not track a trace for every automatically generated room; keep manual corrections in private backups. Normalized catalogs remain in `private/room-data/`. Pyon-Chen remains the established catalog; Johnson-Whittle is the second-hall discovery case.

New halls select `generation: "assisted"` with `catalogFloors` and a `reviews` path in `building.json`; Pyon-Chen selects `generation: "reviewed"` as a legacy adapter. Both publish through `scripts/building_pipeline.py CONFIG --publish`. Discovery and converted geometry are cached in `generated/`; use `--refresh` only to recompute discovery. Run `scripts/building_pipeline.py CONFIG --summary` for counts and leading room families without reading the full ledger. Review a representative room in each family, then reuse its checked extraction logic for matching rooms.

Pyon-Chen predates assisted discovery: `inventory.json` holds 350 room-use decisions and translation instructions; `discovery-rules.json` supports its separate coverage diagnostic. `scripts/prune_derived_traces.py` regenerated and compared 203 translated leaf traces before moving exact matches to ignored `generated/traces/`. Its 51 template sources, 24 other reviewed room traces, and one metadata file remain in the private source directory. Johnson-Whittle's ledger, drafts, automatic traces, model cache, and review queue are reproducible and ignored. Its `reviews.json` and any future `reviewed/` exceptions hold durable decisions. Neither building needs a second catalog schema: both publish `private/room-data/<building-id>.json` and the index.

```bash
# From the repo root:
python3 -m venv /tmp/umd-pdf-venv
/tmp/umd-pdf-venv/bin/pip install -r scripts/requirements-plans.txt
/tmp/umd-pdf-venv/bin/python scripts/building_pipeline.py floor_plans/johnson-whittle/building.json
```

The command writes `floor_plans/johnson-whittle/generated/space-ledger.json`. It lists every Facilities row, plan enclosure proposal, recognized room label, unclosed labeled room, possible bedroom, and review item. It makes no room-use claim from a `900 RESIDENTIAL` code alone; a bedroom-sized area with no closed region only raises a review lead. An enclosure is a **discovery candidate**, not a finished interior-face trace: long CAD lines and short door/window gaps propose its boundary. Thin partitions, angled returns, fixtures, and the innermost usable face still need a reviewed source trace.

Set `ROOM` to a unique room label from the ledger, then create a draft trace without selecting PDF paths by hand:

```bash
/tmp/umd-pdf-venv/bin/python scripts/draft_trace.py floor_plans/johnson-whittle/building.json "$ROOM"
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py convert floor_plans/johnson-whittle/generated/drafts/johnson-whittle-$ROOM.json --out /tmp/johnson-whittle-$ROOM.ts
```

The drafter takes the proposed floor face, detects wall gaps, and uses PDF door-leaf lines to distinguish doors from window leads. It reads the PDF's printed scale instead of fitting dimensions to Facilities area. It never overwrites an existing draft unless `--force` is given. Review the actual wall face, opening types/handing, closets, bathroom connections, and room use before moving a draft into the reviewed inventory. A draft is deliberately absent from the app catalog.

## What discovery can and cannot decide

`space_discovery.py` polygonizes mostly orthogonal, thin CAD lines and bridges short gaps for **discovery only**. It may miss angled or interrupted partitions, join the wrong lines, or find a region that is not a usable interior face. Searchable text and sampled CAD vector glyphs locate room numbers; missing labels, ambiguous labels, and Facilities IDs without closed regions remain explicit ledger entries. The first Johnson-Whittle pass still has many unclosed spaces, so its enclosure count is not a completeness claim.

Use architectural evidence to decide use: an independent corridor entrance, exterior window, and ordinary closet support a bedroom; plumbing fixtures, kitchen casework, shared access, open lounge floor, and service symbols argue for another use. A connected bathroom belongs to its parent only when a drawn opening establishes that connection. Facilities room-use categories and square footage can prioritize a review but never admit a bedroom alone. A genuinely uncertain space stays out of the catalog with a reason in `reviewedSpaces` or the inventory.

## Trace and family review

A reviewed trace records the source PDF hash, page, room label, coordinate system, and independent printed or graphic scale. PDF path IDs are valid only for that exact source hash. Select a single finished interior wall face for the boundary; use `boundaryPaths` and explicit `boundaryBridges` where native vectors need reviewed joins, or coordinates for an exception. The directed loop must close without repeating its first vertex and have positive signed area in model x/z. Record opening wall IDs and spans, door leaf/hinge direction, fixture footprint and facing, and attached-space parent connections. Mark inferred wall thickness, heights, and furniture as schematic. [Room conventions](ROOM_MODEL_CONVENTIONS.md) cover the geometry and layout expectations.

Review one representative of a repeated family first. `room_template.py` checks translated source geometry against each target PDF; use target opening overrides when a repeated footprint has a different door or window. The opt-in `geometry_templates.py` matcher groups reviewed geometry under translation, reflection, and quarter turns using walls, openings, fixtures, and area tolerance. It preserves target room identity and door handedness. Keep a separate family for real bay, closet, opening, bathroom, or dimension differences. Do not copy from a neighboring room on equal Facilities area alone.

Manual corrections belong in local `reviews.json`, legacy `inventory.json`, or `reviewed/` traces. Derived geometry modules, translated traces, ledgers, drafts, and review queues are ignored outputs. The drafter does not overwrite an existing draft by default; move accepted corrections into `reviewed/` before regeneration so they survive cleanup. For Pyon-Chen, run `npm run generate:rooms` explicitly only when its own source inputs change. Routine work on Johnson-Whittle should not regenerate the Pyon-Chen catalog.

## Inputs and review decisions

- `building.json` supplies `buildingId`, `floors` (PDF path, floor, optional page and SHA-256), optional `facilities`, optional `vectorFontSamples`, and eventually `inventory`. It may tune `minimumLinePoints`, `maximumGapPoints`, and area limits per floor when a drawing style needs it.
- The Facilities JSON can use `squareFeetByRoom` or `rooms: { "2101": { "squareFeet": 742, "roomUse": "900 RESIDENTIAL" } }`. A CSV with `room,squareFeet` also works. Preserve exact IDs and source use codes. The Facilities area checks geometry; it never determines geometry or bedroom use.
- Searchable PDF labels are used directly. For CAD stroke-font labels, `vectorFontSamples` points to a few reviewed digit/letter path IDs; the recognizer compares native line and curve geometry, without image rendering. Source PDF hashes protect those path IDs. A label with no closed region remains a `geometry-pending` item, and a region with no confident label remains `unlabeled`.
- Add a `reviews.json` entry only for a decision supported by the plan or another source: `"2101": { "floor": "2", "point": [x, y], "use": "bedroom", "evidence": ["corridor door, exterior window, ordinary closet"] }`. This can correct a label location or use. Repeated enclosure dimensions merely prioritize review; they do not auto-admit a bedroom.
- In the historical reviewed mode, an inventory entry can translate a checked family trace using `template`, `translationPdfPoints`, and explicit `openingOverrides`. In assisted mode, keep only exceptions as reviewed traces and put room-use decisions in `reviews.json`. Keep native walls, doors, windows, fixtures, parent connections, Facilities values, and source notes in any reviewed exception. `intendedOccupancy: 1` or `2` is optional when Housing data establishes it; otherwise furniture quantity stays illustrative.

When `inventory` is configured, the pipeline converts reviewed traces, matches canonical families, and publishes `private/room-data/<buildingId>.json` and the shared `private/room-data/index.json`. The private catalog stores walls, closets, attached spaces, and partitions once per exact canonical geometry; each room stores its own openings, reported area, and source metadata. A family match may normalize dimensions and orientation, but the original reviewed trace remains the authority. Generated per-room TypeScript and the temporary TypeScript catalog are removed after publication. Back up the private JSON alongside the sources. A new hall appears in the private selector and loads on demand through the index without edits to shared frontend components; hall-specific furniture definitions may still be needed for furnished editing. `--partial` can publish reviewed rooms while unresolved leads remain in the review queue.

For the standard agent-assisted batch workflow, `scripts/building_pipeline.py CONFIG --publish` admits labeled residential enclosures with bedroom-sized area and exactly one PDF-supported door and window. It checks each converted area and groups compatible geometry families; `generated/room-review.json` retains rejected and unclosed spaces. This is provisional screening, not official bedroom or occupancy evidence. A corrected trace at `floor_plans/<building-id>/reviewed/ROOM.json` replaces that room's automatic draft and can admit a room whose automatic wall loop did not close; `reviews.json` can exclude a false positive. Johnson-Whittle's app adapter reuses the shared furniture fitter and the published furnishings diagram. Its catalog regenerates explicitly via `npm run generate:johnson` without regenerating Pyon-Chen.

## Updating a private catalog

Run `npm run generate:rooms` for Pyon-Chen or `npm run generate:johnson` for Johnson-Whittle after changing that hall’s source data. Preserve stable room IDs and back up the shared index with both catalogs. Keep all plans, traces and numbered catalogs outside `public/`.

Use `npm run dev:private` to review the local catalogs. Public room types are rebuilt from the standalone measurements in [public-halls.json](../src/data/public-halls.json). Publishing them does not run the private generator or expose its inputs. No Next.js command performs extraction.

## Publishing representative types from a single floor

Set `generation: "representative"` and list only the reviewed types in `representatives` in the private building config. Each type points to one trace in `reviewed/`, including any connected bedroom, vestibule, or bathroom. Use the trace's `preserveOpenings` option to retain measured spans and swings. When the drawings omit the door leaf, mark `swingUnknown` and preserve the jambs. Compare closet bays, room size, and layout before assigning an occupancy type. Keep ambiguous candidates and the source room labels in private files.

For a simplified traditional room, set `rectangle` to the reviewed outer faces in PDF points and `openWardrobe` to true for a single open bay. The publisher projects the measured openings to those faces and builds full-depth dividers using the existing walls for the other sides. Keep the original plan trace for comparison.

For connected units, trace the continuous slab in `floorOutline` using displayed PDF points. Retain each room's usable-face boundary for measurements and furniture placement. Share partitions between adjacent rooms and mark a duplicate wall face with `render: false`. Short perimeter joins are closed during publication. Use `closetDoor: true` for a wardrobe leaf on an interior partition. Set `closetDoors: true` in the building configuration to retain the full partition and door, as in Oakland and Prince Frederick. The default keeps only the jambs.

Trace each counter as a `counter` fixture with its footprint and facing. The Prince Frederick double has one on each side of the shared wall. The Oakland double has one beside each outer closet, with a separate backing wall behind the recess. Keep the two Oakland sink footprints for the shared vanity. The planner uses the same counter and shelf dimensions for rendering, placement and collisions.

Run `scripts/building_pipeline.py CONFIG --publish` to update that hall in `src/data/public-halls.json`. Publication copies the measured geometry and generic descriptions, with anonymous IDs for rooms and attached spaces. Next.js reads the public catalog directly. The private planner also offers these generic types alongside the existing numbered catalogs.
