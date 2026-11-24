# Pyon-Chen Facilities coverage

This ledger accounts for all 446 user-supplied Facilities records classified `900 RESIDENTIAL`. That classification does not identify bedrooms. Run `npm run generate:rooms` to recreate `floor_plans/pyon-chen-coverage.json` with the exact status and evidence for each room.

| Floor | Modeled bedrooms | Attached spaces | Excluded | Unresolved | Total |
|---|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 3 | 3 |
| 1 | 3 | 1 | 7 | 53 | 64 |
| 2 | 41 | 1 | 3 | 30 | 75 |
| 3 | 41 | 1 | 3 | 31 | 76 |
| 4 | 41 | 1 | 3 | 31 | 76 |
| 5 | 41 | 1 | 3 | 31 | 76 |
| 6 | 41 | 1 | 3 | 31 | 76 |
| **Total** | **208** | **6** | **22** | **210** | **446** |

Modeled bedrooms have scale-derived wall, door, window and apparent wardrobe geometry. Their occupancy and official use are unconfirmed. 195 source overlays remain pending review; visual inspection was excluded from this work.

Of the 6 reviewed attached spaces, 5 are included in modeled parents. Room 1123A is linked to unmodeled 1123 and remains a parent-model task.

Reviewed attached spaces: 1123A, 2123A, 3123A, 4123A, 5123A, 6123A.

Reviewed exclusions: 1102, 1102A, 1207, 1235C, 1235D, 1235F, 1235G, 2202A, 2204, 2239, 3115, 3202A, 3239, 4115, 4202A, 4239, 5115, 5202A, 5239, 6115, 6202A, 6239.

Unresolved includes 1 plan-reviewed uncertain space and 209 records without a use or geometry review. Their Facilities area, room number and residential code alone cannot establish bedroom use. See the JSON ledger for every room and its review status.

## Remaining records by floor and reported area

| Floor | Under 100 sq. ft. | 100–199 | 200–299 | 300+ |
|---|---:|---:|---:|---:|
| 0 | 0 | 1 | 1 | 1 |
| 1 | 12 | 16 | 19 | 6 |
| 2 | 14 | 2 | 11 | 3 |
| 3 | 14 | 2 | 12 | 3 |
| 4 | 14 | 2 | 12 | 3 |
| 5 | 14 | 2 | 12 | 3 |
| 6 | 14 | 2 | 12 | 3 |

The repeated `x112` spaces (147 sq. ft.) need a separate compact trace: the floor-2 vector outline measured 143.11 sq. ft. (−2.64% from Facilities), so it was withheld. The repeated `x147` end rooms (221 sq. ft.) did not pass the current boundary reuse check; a provisional floor-2 outline differed by −2.19% and was withheld. Other repeated 200–299 sq. ft. corridor and wing rooms may share geometry, but area and room suffix alone do not prove that.

The 66–81 sq. ft. `x126–x133` and `x218–x225` clusters still need plan-use and parent-door review. The large `x201/x202` spaces (478/653 sq. ft.) have no supported bedroom assignment. First-floor and ground-floor records need separate review.

## Manual review

- Determine official room uses and occupancy from an authorized housing or Facilities source, especially the unreviewed records and small numbered spaces.
- Inspect pending source overlays and furniture/wardrobe orientation for the modeled candidates.
- Check the repeated `x101` area convention: the native outline is 147.99 versus 145 Facilities sq. ft. (+2.06%); its 0.34-PDF-point drafted corner gap is explicitly bridged in the source trace.
- Trace distinct bedroom shapes that did not pass vector template reuse, including the remaining central row and end rooms. Confirm parent assignments for the excluded `1235C/D/F/G` and `x202A` auxiliary spaces if they later enter a parent model.
- Model 1123 with its connected 1123A bathroom; resolve the x123A bathroom area-basis discrepancy.
