# Pyon-Chen coverage

The authoritative room-by-room diagnostic is `floor_plans/pyonchen/pyon-chen-coverage.json`, generated from `floor_plans/pyonchen/room_inventory.json` and the 446 supplied Facilities records by `scripts/coverage_report.py`. Facilities `900 RESIDENTIAL` does not establish bedroom use. Regenerate this report only when Pyon-Chen coverage work is requested.

| Status | Rooms |
| --- | ---: |
| Modeled bedrooms | 271 |
| Attached spaces | 6 |
| Reviewed exclusions | 72 |
| Unresolved Facilities records | 97 |

The five `x217` rooms are user-confirmed lounges/common spaces. `x125`, `x148`, and `x215` are study/common; `1108` and the first-floor 1200 wing are non-bedroom. Their exact support subtypes are not all established. The unresolved set includes small bathroom/support clusters and unusual common or suite spaces; inspect each record's reason in the JSON ledger before changing its use.

Room 1123A traces 100.62 sq. ft. against 77 Facilities sq. ft.; the area basis remains unresolved. The five analogous upper-floor attached bathrooms have the same issue. Do not resize their reviewed boundaries to match Facilities. Occupancy assignments are unavailable, and 258 existing source overlays remain pending manual review. The current Pyon-Chen catalog is the stable baseline.
