# Pyon-Chen multi-room extraction study

Reviewed 2026-11-16. This records the earlier five-case **geometry experiment**, not a residential catalog. **Correction:** kitchen-like 1207 is excluded, and open-passage 1148 is uncertain and withheld. See [the screened bedroom pipeline](PYON_CHEN_BEDROOM_PIPELINE.md) for the current 12 likely candidates and pending reviews. The five historical outlines use the same polygon floor and wall renderer. **These are drawing-derived room outlines, not verified occupancy templates.** No single/double/triple/RA classification is assigned. The first-floor RES/DRF-RR labels do not establish occupancy.

## Cases and results

| Room / drawing | Geometry tested | Traced floor, sq. ft. | Reported area | Signed difference | Boundary extraction |
| --- | --- | ---: | ---: | ---: | --- |
| 2136 / floor 2 | Reference: two partition fingers | 221.8096 | 221, user-provided Facilities value | +0.8096 / +0.3663% | Existing 12-vertex coordinate trace |
| 2103 / floor 2 | Smaller room, one partition finger | 148.0002 | Not available | Not assessed | 10 selected paths + 2 gap bridges → 12 edges |
| 1142 / floor 1 | Exterior step, corner-column returns and two fingers | 206.7495 | 207, printed room label | −0.2505 / −0.1210% | 20 selected paths + 2 bridges → 22 edges |
| 1207 / floor 1 | Larger L shape, two column recesses, casework ambiguity | 249.5181 | 251, printed room label | −1.4819 / −0.5904% | 16 selected paths + 3 bridges → 19 edges |
| 1148 / floor 1 | End/corner space, column notches, glazed runs, open passage | 252.6000 | 252, printed room label | +0.6000 / +0.2381% | 17 selected paths/items + 2 bridges → 19 edges; 5 overrun pieces trimmed |

Values come from independent scale calibration and polygon area. No dimension was adjusted to fit reported square footage. The new three first-floor labels were visually checked inside the actual room outlines. They are published drawing labels, not field measurements. The 221 figure remains attributed to the user pending an authorized inventory export. Do not transfer first-floor areas to second-floor room numbers.

All six upper-floor PDFs, which include bedrooms and shared/service spaces, were inspected as vectors. Their straight-line item counts were 31,435 / 17,569 / 17,656 / 16,654 / 17,745 / 18,352 for floors 1–6. These counts include labels and fixtures, not just walls. Floors 3–6 broadly repeat floor 2; the earlier footprint comparison remains relevant. The distinct study cases come from floors 1 and 2 rather than counting repeated floors as different geometries.

## What is now programmatic

`plan_geometry.py convert` accepts **selected source paths** in addition to the original explicit coordinate boundary:

1. Read selected straight vector paths directly from the checksummed PDF, applying page rotation.
2. Optionally select particular items from a path. This matters for room 1148: PDF path 30974 contains unrelated drawing items, so only item 2 is selected.
3. Add reviewed gap/closure bridges. Split selected lines at intersections and remove dangling wall overruns.
4. Walk the resulting single closed loop, orient it consistently in model x/z, and center its bounding envelope.
5. Compute metric coordinates, wall lengths, opening offsets, bounds, polygon area and optional reported-area differences.
6. Emit the same typed geometry module and a boundary overlay for visual review.

Opening `spanPath` annotations can read a dimension directly from a selected glazing/leaf line instead of copying its endpoint coordinates. Door swing metadata supports both inward and outward poses. All four new geometries use this path-selection method: no custom JSX, manually entered room lengths, or room-specific mesh builders were added.

The converter fails on open/branched or multiple selected loops rather than inventing a closure. It is a small straight-segment assembler using PyMuPDF, not a semantic PDF parser or an automatic room detector. The new extraction code adds no dependency.

## What still requires manual work

- Identify the room label, intended space boundary, page scale bar and correct finished interior faces among duplicate finish/center/outer lines.
- Select the relevant path IDs/items. Outlined text, furniture/casework and structural lines are not automatically classified.
- Annotate openings, room-area labels, interpretation of partitions, and deliberate closures. Source checksums protect reproducibility but not the correctness of these choices.
- Review the generated overlay. All four new overlays were checked against the original page crops.

Specific uncertainties retained in the data and UI:

- **1207:** a straight closure behind sink/casework keeps that floor area in the architectural outline. The casework itself is not modeled. This is an interpretation, not a measured hidden wall.
- **1148:** its dashed northern room-allocation edge is a floor boundary, not a wall. `Wall.kind = "allocation"` prevents extrusion. A 0.36-point northwest finish-line join is explicit. Glazing spans and the outward door's symbol hinge are projected onto the selected interior wall plane; vertical window geometry remains unknown.
- **2103 / 1142:** drawn partition fingers are floor notches; their unknown heights are not extruded and their storage function is unconfirmed.
- **All new samples:** ceiling 8 ft, door height 80 in, window sill 34 in, window height 48 in, and uniform 3-inch wall thickness are explicit visualization placeholders. Only floor and opening plan coordinates are extracted. Fixtures and furniture are omitted rather than assigned without evidence.

The original 2136 furniture arrangement is retained separately and can be shown with the illustrative-furniture checkbox. It is hidden initially so that all five floor outlines are easier to compare. New samples have empty layouts; that does not mean the real rooms are unfurnished. Switching samples resets the camera and uses the same renderer.

## Verification and limits

Build and TypeScript checks passed. Focused geometry checks covered all five wall loops, concave floor triangulation/area agreement, triangle containment, opening bounds, door swing directions, the allocation boundary and available area differences. The original UI selector bound the geometry samples without establishing residential use; the current selector is now screened by independent room-use evidence. Browser visual verification was skipped per the user's earlier instruction.

This proves that a **reviewed, semi-manual vector workflow** can produce several materially different outlines with one renderer. It does **not** prove unattended conversion of hundreds of rooms. Area agreement below 0.6% in four selected cases does not establish physical accuracy, exact usable clearance or general error bounds.

The current bottleneck is finding and interpreting paths, not conversion or rendering. Before bulk coverage, the next useful improvement is a lightweight way to pick/review source paths, plus more independent measurements or inventory records. Reuse already checked footprint families carefully; compare openings, dates and scale separately. Curved walls, interior holes, disconnected spaces and automatic occupancy recognition remain unsupported.

See [workflow commands](FLOOR_PLAN_WORKFLOW.md), [original plan audit](PYON_CHEN_PLAN_NOTES.md), and the checksummed inputs in `floor_plans/traces/`. Edit trace selections and regenerate; do not edit the generated room coordinates.
