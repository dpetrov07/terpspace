# Room geometry and layout conventions

These conventions capture choices made while correcting Pyon-Chen. Use them when reviewing a new hall's traces and generated room data. PDF linework, Facilities records, and rendered appearance are different evidence; a good area match or plausible 3D view does not establish a correct room.

## Floors and walls

- Trace one continuous, positively wound floor boundary on the **innermost usable wall face**. Follow real columns, angled returns, and insets, but omit construction cavities, stray CAD fragments, duplicate exterior outlines, and unsupported protrusions. Keep closet recesses and connected attached spaces floored; an allocation edge can bound floor area without becoming a physical wall.
- Use a single physical wall for each partition. The current renderer uses a schematic 5-inch solid for interior walls and a thin exterior finish outline. Keep interior and closet partitions opaque and capped across tops and ends; join intersections without ground showing through. Mark an attached-space wall already drawn by the parent as nonrendering rather than extruding it twice. `plan_geometry.py` checks simple loops and recognizes some shared runs; ambiguous ownership belongs in the reviewed trace.
- Source wall separations are recorded as `thicknessPoints`; a fallback `wallThicknessInches` is a visualization assumption. Do not treat schematic wall height or thickness as field measurements.

## Openings, closets, bathrooms

- Record doors and windows against the wall ID with measured plan spans. Separate a wall gap from an inner window symbol or door leaf where the drawing shows both. For Pyon-Chen and Johnson-Whittle planner models, the shared room-data pass places each entrance door and window at the exact midpoint of its wall, rounds window widths to whole inches, and sets the leaf hinge on the doorway edge. The source traces retain their PDF coordinates for comparison.
- Keep the entrance leaf attached to the drawn hinge and open by default, with the PDF's left/right handing and swing. Mirroring a family may change the transform, but each target keeps its own door ID and handedness. Check that opening cuts leave continuous wall sections and no floating leaves.
- Give an apparent wardrobe a plan-bounded footprint and a `front` facing the bedroom; place its rack against the back wall. Repeated rooms should share closet dimensions and orientation after transformation. Leave the closet entrance open, without an invented overhead header. Exact cabinet construction and height remain schematic.
- Johnson-Whittle family normalization transforms canonical closet footprints and their 5-inch interior partitions together, retaining each target room's ID and orientation. Keep distinct one- and two-closet families separate.
- Include a bathroom in a parent bedroom only when a drawn door supports the connection. Keep its numbered area, boundary, solid partition, opening, and sink/shower/toilet symbol footprints distinct. Fixture appearance and vertical dimensions are schematic. A bathroom area disagreement with Facilities is a review item, not a reason to distort the walls.

## Furniture defaults

`src/data/buildings/pyon-chen/layouts.ts` fits complete bed, desk, and dresser sets against the modeled polygon and access zones. For a single, prefer a bed in a back corner with the desk and dresser together against a useful wall. For a double, follow the room 1136 convention: beds along opposite side walls, with a desk and dresser on each side. Keep pillows toward the back wall where the room shape allows it. In irregular rooms, prefer compact wall-adjacent arrangements over pieces scattered in the center.

A layout is offered only if its full set fits the floor and avoids furniture collisions, entry/door swing, windows, and closet access. Room-specific occupancy is authoritative only when sourced; otherwise closet count selects an **illustrative** one- or two-set default. A valid fit does not prove that the furniture is supplied or that the room is officially a single or double. Published furniture sizes and their desk conflict are recorded in [the source reference](PYON_CHEN_FURNITURE_SPECS.md).

## Reuse and manual corrections

Compare neighboring and cross-floor rooms by wall loop, wall roles/thickness, opening kind/span, door hinge, fixture footprint/front, and attached spaces. `geometry_templates.py` can align reviewed rooms under translation, quarter turns, and reflection. Share canonical dimensions only after target PDF walls and openings agree; preserve the target's room ID, source trace, Facilities value, and door handing. Small area or dimension differences may be genuine: Pyon-Chen `x207` differs from narrower `x209`, and `x210` has its own returns. Attached-bathroom and stepped-window rooms also need separate review.

Keep corrections in tracked building config, reviewed inventory, or source trace JSON. Generated TypeScript and review ledgers are rebuildable outputs; do not edit them as the only copy of a fix. A draft trace is never catalog evidence until its use, finished faces, openings, closets, and connections are reviewed.
