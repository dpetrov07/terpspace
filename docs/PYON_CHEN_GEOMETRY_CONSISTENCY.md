# Pyon-Chen geometry consistency — 2026-12-06

Run `python3 scripts/room_consistency.py` for the raw-trace comparison. The current 252-room run finds 48 exact raw families; near pairs remain review leads. The planner makes a separate, approximate normalization choice without rewriting generated raw traces or Facilities areas.

## Planner templates: earlier 208-room baseline

`scripts/geometry_templates.py` groups generated rooms by the same ordered wall roles, opening/wall roles, hinge side and swing, fixture roles and fronts, with no attached space. It accepts at most 130 mm difference in wall vertices, opening offset/size, or fixture position/size, and at most 8 sq. ft. difference in traced area. `room_pipeline.py` keeps the three previously chosen representatives, then uses a room near each remaining group's median area. The matcher uses geometry and structure, not room-number suffix lists. Each matched room receives the canonical walls, openings and fixtures in the catalog; its raw source file, room identity, reported area and area comparison stay available.

| Canonical room | Rooms sharing modeled geometry | Raw geometries changed by this template |
| --- | ---: | ---: |
| 2136, two closets | 100 | 90 |
| 2103, compact one closet | 25 | 20 |
| 2104, opposite compact layout | 20 | 15 |
| 2119, two closets with different wall structure | 25 | 20 |
| 2146, compact one closet | 10 | 5 |
| 2101, 2102, 2234, 2238 (already exact copies) | 20 | 0 |
| **Total** | **200 in nine families** | **150** |

The subsequent central-row and room-discovery passes added 44 rooms in nine further matched families. The current catalog has **244 of 252 rooms in 18 shared planner families**. New source families include `x112/x114/x118`, `x147`, `x206/x208`, `x207`, `x210`, and the first-floor `1134/1138` and `1136/1140` pairs. `x207` remains distinct from the narrower `x209` family; `x210` retains its own wall returns. Native source traces, Facilities values and room IDs remain separate from planner normalization.

The prior rules grouped 100 rooms and changed 75 raw geometries. This pass changes 75 more raw geometries and adds 100 rooms to shared families, including 20 that were already exact copies. `2136` now also covers the compatible `x226–x233` and `x235` rooms on floors 2–6. `4231` and `4232`, plus `4226–4230` and `4233`, now share the same 3.442498 × 6.034090 m modeled bounds, wall loop, window, door and two closet footprints. Their original raw areas range from 216.59 to 221.97 sq. ft.; the modeled template is 221.81 sq. ft. This is an approximate modeling choice, not a correction to Facilities' room-area records. `2119` groups the compatible `x119/x121/x209/x211/x213` rooms; `2146` groups the `x144/x146` rooms.

The generated Pyon-Chen traces already put the paired hallway rooms into the same entrance-relative orientation and use matching wall/fixture IDs, so opposite-side rooms receive the same template directly. The generic matcher requires that aligned role structure; it does not yet rotate or reflect arbitrary hall data with different wall IDs. The compact `2103` and `2104` mirror-like patterns therefore remain distinct, as do attached-bathroom `x123`, first-floor exceptions, and the end-of-hall `x234/x238` shapes. The latter have a door offset difference slightly above the tolerance and retain their separate plan evidence. `1142` retains its stepped window bay. These cases need explicit architectural review before further merging.

The 252 modeled wall loops and openings pass catalog-wide continuity/span checks after grouping. The entrance-relative camera bounds are identical within each canonical family; 4231/4232 have the same 2136 bounds. The matcher preserves closet front tags and door hinge/swing roles. TypeScript and the production build pass, and the layout fitter checks each illustrative furniture arrangement against the modeled geometry when the catalog loads. Existing saved layouts keep their keys and use the current checked-default fallback if an older placement no longer fits. No browser or visual application testing was performed for this update.
