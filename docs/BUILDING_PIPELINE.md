# Adding a residence hall

Use the same PyMuPDF extraction code for each hall. Each hall uses `floor_plans/<building-id>/`: tracked `building.json`, `facilities.json`, `reviews.json`, `pdfs/`, and canonical or exceptional `reviewed/` traces. Ignored `generated/` holds ledgers, drafts, translated and automatic traces, model caches, and review queues. Pyon-Chen keeps its legacy `inventory.json` and `discovery-rules.json`. Do not track a trace for every automatically generated room; keep manual corrections in tracked inputs. Normalized catalogs remain in `public/room-data/`. Pyon-Chen remains the established catalog; Johnson-Whittle is the second-hall discovery case.

New halls select `generation: "assisted"` with `catalogFloors` and a `reviews` path in `building.json`; Pyon-Chen selects `generation: "reviewed"` as a legacy adapter. Both publish through `scripts/building_pipeline.py CONFIG --publish`. Discovery and converted geometry are cached in `generated/`; use `--refresh` only to recompute discovery. Run `scripts/building_pipeline.py CONFIG --summary` for counts and leading room families without reading the full ledger. Review a representative room in each family, then reuse its checked extraction logic for matching rooms.

Pyon-Chen predates assisted discovery: `inventory.json` holds 350 room-use decisions and translation instructions; `discovery-rules.json` supports its separate coverage diagnostic. `scripts/prune_derived_traces.py` regenerated and compared 203 translated leaf traces before moving exact matches to ignored `generated/traces/`. Its 51 template sources, 24 other reviewed room traces, and one metadata file remain tracked. Johnson-Whittle's ledger, drafts, automatic traces, model cache, and review queue are reproducible and ignored. Its `reviews.json` and any future `reviewed/` exceptions hold durable decisions. Neither building needs a second production schema: both publish `public/room-data/<building-id>.json` and the index.

```bash
# From the repo root:
python3 -m venv /tmp/umd-pdf-venv
/tmp/umd-pdf-venv/bin/pip install -r scripts/requirements-plans.txt
/tmp/umd-pdf-venv/bin/python scripts/building_pipeline.py floor_plans/johnson-whittle/building.json
```

The command writes `floor_plans/johnson-whittle/generated/space-ledger.json`. It lists every Facilities row, plan enclosure proposal, recognized room label, unclosed labeled room, possible bedroom, and review item. It makes no room-use claim from a `900 RESIDENTIAL` code alone; a bedroom-sized area with no closed region only raises a review lead. An enclosure is a **discovery candidate**, not a finished interior-face trace: long CAD lines and short door/window gaps propose its boundary. Thin partitions, angled returns, fixtures, and the innermost usable face still need a reviewed source trace.

For an enclosure with a unique room label, create a draft trace without selecting PDF paths by hand:

```bash
/tmp/umd-pdf-venv/bin/python scripts/draft_trace.py floor_plans/johnson-whittle/building.json 2235
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py convert floor_plans/johnson-whittle/generated/drafts/johnson-whittle-2235.json --out /tmp/johnson-whittle-2235.ts
```

The drafter takes the proposed floor face, detects wall gaps, and uses PDF door-leaf lines to distinguish doors from window leads. It reads the PDF's printed scale instead of fitting dimensions to Facilities area. It never overwrites an existing draft unless `--force` is given. Review the actual wall face, opening types/handing, closets, bathroom connections, and room use before moving a draft into the reviewed inventory. A draft is deliberately absent from the app catalog.

## What discovery can and cannot decide

`space_discovery.py` polygonizes mostly orthogonal, thin CAD lines and bridges short gaps for **discovery only**. It may miss angled or interrupted partitions, join the wrong lines, or find a region that is not a usable interior face. Searchable text and sampled CAD vector glyphs locate room numbers; missing labels, ambiguous labels, and Facilities IDs without closed regions remain explicit ledger entries. The first Johnson-Whittle pass still has many unclosed spaces, so its enclosure count is not a completeness claim.

Use architectural evidence to decide use: an independent corridor entrance, exterior window, and ordinary closet support a bedroom; plumbing fixtures, kitchen casework, shared access, open lounge floor, and service symbols argue for another use. A connected bathroom belongs to its parent only when a drawn opening establishes that connection. Facilities room-use categories and square footage can prioritize a review but never admit a bedroom alone. A genuinely uncertain space stays out of the catalog with a reason in `reviewedSpaces` or the inventory. [Pyon-Chen lessons](PYON_CHEN_LESSONS.md) document the classifications that previously went wrong.

## Trace and family review

A reviewed trace records the source PDF hash, page, room label, coordinate system, and independent printed or graphic scale. PDF path IDs are valid only for that exact source hash. Select a single finished interior wall face for the boundary; use `boundaryPaths` and explicit `boundaryBridges` where native vectors need reviewed joins, or coordinates for an exception. The directed loop must close without repeating its first vertex and have positive signed area in model x/z. Record opening wall IDs and spans, door leaf/hinge direction, fixture footprint and facing, and attached-space parent connections. Mark inferred wall thickness, heights, and furniture as schematic. [Room conventions](ROOM_MODEL_CONVENTIONS.md) cover the geometry and layout expectations.

Review one representative of a repeated family first. `room_template.py` checks translated source geometry against each target PDF; use target opening overrides when a repeated footprint has a different door or window. The opt-in `geometry_templates.py` matcher groups reviewed geometry under translation, reflection, and quarter turns using walls, openings, fixtures, and area tolerance. It preserves target room identity and door handedness. Keep a separate family for real bay, closet, opening, bathroom, or dimension differences. Do not copy from a neighboring room on equal Facilities area alone.

Manual corrections belong in tracked `reviews.json`, legacy `inventory.json`, or `reviewed/` traces. Derived geometry modules, translated traces, ledgers, drafts, and review queues are ignored outputs. The drafter does not overwrite an existing draft by default; move accepted corrections into `reviewed/` before regeneration so they survive cleanup. For Pyon-Chen, run `npm run generate:rooms` explicitly only when its own source inputs change. Routine work on Johnson-Whittle should not regenerate the Pyon-Chen catalog.

## Inputs and review decisions

- `building.json` supplies `buildingId`, `floors` (PDF path, floor, optional page and SHA-256), optional `facilities`, optional `vectorFontSamples`, and eventually `inventory`. It may tune `minimumLinePoints`, `maximumGapPoints`, and area limits per floor when a drawing style needs it.
- The Facilities JSON can use `squareFeetByRoom` or `rooms: { "2101": { "squareFeet": 742, "roomUse": "900 RESIDENTIAL" } }`. A CSV with `room,squareFeet` also works. Preserve exact IDs and source use codes. The Facilities area checks geometry; it never determines geometry or bedroom use.
- Searchable PDF labels are used directly. For CAD stroke-font labels, `vectorFontSamples` points to a few reviewed digit/letter path IDs; the recognizer compares native line and curve geometry, without image rendering. Source PDF hashes protect those path IDs. A label with no closed region remains a `geometry-pending` item, and a region with no confident label remains `unlabeled`.
- Add a `reviews.json` entry only for a decision supported by the plan or another source: `"2101": { "floor": "2", "point": [x, y], "use": "bedroom", "evidence": ["corridor door, exterior window, ordinary closet"] }`. This can correct a label location or use. Repeated enclosure dimensions merely prioritize review; they do not auto-admit a bedroom.
- In the historical reviewed mode, an inventory entry can translate a checked family trace using `template`, `translationPdfPoints`, and explicit `openingOverrides`. In assisted mode, keep only exceptions as reviewed traces and put room-use decisions in `reviews.json`. Keep native walls, doors, windows, fixtures, parent connections, Facilities values, and source notes in any reviewed exception. `intendedOccupancy: 1` or `2` is optional when Housing data establishes it; otherwise furniture quantity stays illustrative.

When `inventory` is configured, the pipeline converts reviewed traces, matches canonical families, and publishes `public/room-data/<buildingId>.json` and the shared `public/room-data/index.json`. The production catalog stores walls, closets, attached spaces, and partitions once per exact canonical geometry; each room stores its own openings, reported area, and source metadata. A family match may normalize dimensions and orientation, but the original reviewed trace remains the authority. Generated per-room TypeScript and the temporary TypeScript catalog are removed after publication. Commit the production JSON with source changes. A new hall appears in the selector and loads on demand through the index without edits to shared frontend components; hall-specific furniture definitions may still be needed for furnished editing. `--partial` can publish reviewed rooms while unresolved leads remain in the review queue.

For the standard agent-assisted batch workflow, `scripts/building_pipeline.py CONFIG --publish` admits labeled residential enclosures with bedroom-sized area and exactly one PDF-supported door and window. It checks each converted area and groups compatible geometry families; `generated/room-review.json` retains rejected and unclosed spaces. This is provisional screening, not official bedroom or occupancy evidence. A corrected trace at `floor_plans/<building-id>/reviewed/ROOM.json` replaces that room's automatic draft and can admit a room whose automatic wall loop did not close; `reviews.json` can exclude a false positive. Johnson-Whittle's app adapter reuses the shared furniture fitter and the published furnishings diagram. Its floor-2 through floor-6 catalog regenerates explicitly via `npm run generate:johnson` without regenerating Pyon-Chen.

Pyon-Chen's existing command still works:

```bash
npm run generate:rooms
```

It writes normalized production JSON and removes temporary geometry modules. Source overlays remain an optional manual review artifact. Use `scripts/plan_geometry.py inspect` only when a specific trace needs path IDs; it creates an image, so it is outside the current no-screenshot workflow. For an ordinary script change, use Python syntax checking or a single-room conversion; reserve catalog-wide regeneration, TypeScript checks, and a production build for a relevant milestone or regression risk.

## Johnson-Whittle status

The supplied Facilities list contains 568 unique IDs across floors 0–7. The row areas sum to **116,303 sq. ft.**, while the pasted page footer says **116,282 sq. ft.**; both are retained without adjustment. The PDF-only pass found 89 distinct vector labels on each floor 2–6. The provisional catalog includes 273 rooms: 50 per floor on 2–6 and 23 on floor 1. `inferEntryClosets` recovers entry-side wardrobe pockets from PDF partition lines, straightens short closet-shaped exterior indents, keeps the floor continuous, and generates thick interior partitions. Room 2235 now traces 223.40 versus 221 Facilities sq. ft. (+1.09%); its detailed closet construction and use remain review items. Reviewed x126 and x211 canonical traces now cover those two confirmed bedroom positions on floors 2–6; x211 includes its separately numbered attached bathroom. The user reviewed x106, x108, x110, x117, x139, x220, x255, and 3105 as non-bedrooms. Floor-1 rooms 1211, 1213, 1218, 1230–1246, 1250, 1251, and 1253 are included using recovered repeated enclosures and floor-1 openings and closets. First-floor 1112, 1207, 1214A/B, and 1117A remain unresolved. Floors 0 and 7 have no supported bedroom candidates in the cached ledger. x211A traces about 103 sq. ft. against 75 Facilities sq. ft.; its bathroom partition and schematic door swing merit further source review. No Johnson-Whittle occupancy list has been supplied.

## Deployment data

`npm run dev`, `npm run build`, and `npm run typecheck` read committed production catalogs and never regenerate plans. Run `npm run generate:rooms` or `npm run generate:johnson` explicitly after changing source evidence, review the resulting JSON diff, and commit it. For a new configured hall, use the building pipeline with a reviewed inventory or the provisional auto-room generator; both publish the same format and update the index. `floor_plans/` contains extraction inputs and review/intermediate data, never browser assets. Production delivery uses only `public/room-data/`.
