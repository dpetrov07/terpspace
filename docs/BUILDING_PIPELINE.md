# Adding a residence hall

Use the same PyMuPDF extraction code for each hall. A building JSON names its floor PDFs, Facilities export, optional vector glyph samples, and reviewed inventory. Pyon-Chen remains the established catalog; Johnson-Whittle is the second-hall discovery case.

```bash
# From the repo root:
python3 -m venv /tmp/umd-pdf-venv
/tmp/umd-pdf-venv/bin/pip install -r scripts/requirements-plans.txt
/tmp/umd-pdf-venv/bin/python scripts/building_pipeline.py floor_plans/johnsonwittle/building.json
```

The command writes `floor_plans/johnsonwittle/space-ledger.json`. It lists every Facilities row, plan enclosure proposal, recognized room label, unclosed labeled room, possible bedroom, and review item. It makes no room-use claim from a `900 RESIDENTIAL` code alone; a bedroom-sized area with no closed region only raises a review lead. An enclosure is a **discovery candidate**, not a finished interior-face trace: long CAD lines and short door/window gaps propose its boundary. Thin partitions, angled returns, fixtures, and the innermost usable face still need a reviewed source trace.

For an enclosure with a unique room label, create a draft trace without selecting PDF paths by hand:

```bash
/tmp/umd-pdf-venv/bin/python scripts/draft_trace.py floor_plans/johnsonwittle/building.json 2235
/tmp/umd-pdf-venv/bin/python scripts/plan_geometry.py convert floor_plans/johnsonwittle/drafts/johnson-whittle-2235.json --out /tmp/johnson-whittle-2235.ts
```

The drafter takes the proposed floor face, detects wall gaps, and uses PDF door-leaf lines to distinguish doors from window leads. It reads the PDF's printed scale instead of fitting dimensions to Facilities area. It never overwrites an existing draft unless `--force` is given. Review the actual wall face, opening types/handing, closets, bathroom connections, and room use before moving a draft into the reviewed inventory. A draft is deliberately absent from the app catalog.

## Inputs and review decisions

- `building.json` supplies `buildingId`, `floors` (PDF path, floor, optional page and SHA-256), optional `facilities`, optional `vectorFontSamples`, and eventually `inventory`. It may tune `minimumLinePoints`, `maximumGapPoints`, and area limits per floor when a drawing style needs it.
- The Facilities JSON can use `squareFeetByRoom` or `rooms: { "2101": { "squareFeet": 742, "roomUse": "900 RESIDENTIAL" } }`. A CSV with `room,squareFeet` also works. Preserve exact IDs and source use codes. The Facilities area checks geometry; it never determines geometry or bedroom use.
- Searchable PDF labels are used directly. For CAD stroke-font labels, `vectorFontSamples` points to a few reviewed digit/letter path IDs; the recognizer compares native line and curve geometry, without image rendering. Source PDF hashes protect those path IDs. A label with no closed region remains a `geometry-pending` item, and a region with no confident label remains `unlabeled`.
- Add a `reviewedSpaces` entry only for a decision supported by the plan or another source: `"2101": { "floor": "2", "point": [x, y], "use": "bedroom", "evidence": ["corridor door, exterior window, ordinary closet"] }`. This can correct a label location or use. Repeated enclosure dimensions merely prioritize review; they do not auto-admit a bedroom.
- Once a bedroom family is reviewed, add its native trace and room-use evidence to an inventory using the existing `room_inventory.json` shape. A translated member can use `template`, `translationPdfPoints`, and explicit `openingOverrides`. Keep native walls, doors, windows, fixtures, parent connections, Facilities values, and source notes in each target trace. `intendedOccupancy: 1` or `2` is optional when Housing data establishes it; otherwise furniture quantity stays illustrative.

When `inventory` is configured, the same command converts reviewed traces and writes `src/data/generated/<buildingId>-room-catalog.ts`. It fails on a reviewed bedroom without geometry and on strong unreviewed bedroom leads. `--partial` permits a representative floor catalog while the review queue remains visible. The generated catalog uses canonical dimensions across matched rotations/reflections; each room keeps its target IDs and door handing. A new hall needs a small data adapter and registry entry to display the generated catalog, using the existing room schema and renderer; extraction scripts and shared components stay the same.

Pyon-Chen's existing command still works:

```bash
npm run generate:rooms
```

It now skips unchanged converted room modules when building without previews. Source overlays remain an optional manual review artifact. Use `scripts/plan_geometry.py inspect` only when a specific trace needs path IDs; it creates an image, so it is outside the current no-screenshot workflow.

## Johnson-Whittle starting point

The supplied Facilities list contains 568 unique IDs across floors 0–7. The row areas sum to **116,303 sq. ft.**, while the pasted page footer says **116,282 sq. ft.**; both are retained without adjustment. The PDF-only proof found 89 distinct vector labels on each of floors 2–6. It proposes 314 possible-bedroom review leads: 242 repeated labeled enclosures and 72 bedroom-sized residential labels without closed wall loops. The ten missing plan-label matches are `0132B–F` and `1214B–F`; they remain in the ledger. More labels than closed regions is expected at this stage because interrupted or angled walls do not always polygonize. Those rooms appear by ID in the review queue instead of disappearing. A source-backed draft for 2235 has an eight-vertex room face, one door leaf, and one window lead; it traces 217.37 versus 221 Facilities sq. ft. (−1.64%). Independent drafts for neighboring 2237 and floor-3 3235 match its geometry family under the tighter matcher. Their use, closets, and exact faces await manual review. No Johnson-Whittle occupancy list or reviewed bedroom trace has been supplied, so the command stops after discovery for this hall.
