# Pyon-Chen Facilities coverage

This ledger accounts for all 446 user-supplied Facilities records classified `900 RESIDENTIAL`. That classification does not identify bedrooms. The exact status and evidence for each room are in [`pyon-chen-coverage.json`](../floor_plans/pyon-chen-coverage.json).

| Floor | Modeled bedrooms | Attached spaces | Excluded | Unresolved | Total |
|---|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 3 | 3 |
| 1 | 3 | 1 | 3 | 57 | 64 |
| 2 | 31 | 1 | 1 | 42 | 75 |
| 3 | 31 | 1 | 1 | 43 | 76 |
| 4 | 31 | 1 | 1 | 43 | 76 |
| 5 | 31 | 1 | 1 | 43 | 76 |
| 6 | 31 | 1 | 1 | 43 | 76 |
| **Total** | **158** | **6** | **8** | **274** | **446** |

Modeled bedrooms have scale-derived wall, door, window and apparent wardrobe geometry. Their occupancy and official use are unconfirmed. 145 source overlays remain pending review; visual inspection was excluded from this work.

Of the 6 reviewed attached spaces, 5 are included in modeled parents. Room 1123A is linked to unmodeled 1123 and remains a parent-model task.

Reviewed attached spaces: 1123A, 2123A, 3123A, 4123A, 5123A, 6123A.

Reviewed exclusions: 1102, 1102A, 1207, 2204, 3115, 4115, 5115, 6115.

Unresolved includes 15 plan-reviewed uncertain spaces and 259 records without a use or geometry review. Their Facilities area, room number and residential code alone cannot establish bedroom use. See the JSON ledger for every room and its review status.

## Manual review

- Determine official room uses and occupancy from an authorized housing or Facilities source, especially the unreviewed records and small numbered spaces.
- Inspect pending source overlays and furniture/wardrobe orientation for the modeled candidates.
- Trace distinct bedroom shapes that did not pass vector template reuse, including the remaining central row and end rooms.
- Model 1123 with its connected 1123A bathroom; resolve the x123A bathroom area-basis discrepancy.
