# Pyon-Chen and Johnson-Whittle furniture

The [Pyon-Chen Facilities page](https://drf.umd.edu/facilities/residence-halls-communities/pyon-chen-hall) and [room furnishings PDF](https://drf.umd.edu/sites/default/files/2025-12/pyon-chen-johnson-whittle-room-furnishings.pdf) provide the dimensions recorded in `src/data/buildings/pyon-chen/furniture.ts`. The [Johnson-Whittle Facilities page](https://drf.umd.edu/facilities/residence-halls-communities/johnson-whittle-hall) lists the same standard furniture sizes. Both halls use the same diagram. Published sizes do not establish the items assigned to a particular room. Dimensions below are inches.

| Item | Published overall dimensions | Open issue |
| --- | --- | --- |
| Adjustable lifted bed | 85 × 39 × 36 | Actual height setting unknown. |
| PDF single bed | 81 × 40 × 38 | Distinct from the webpage's single/lifted bed. |
| Adjustable bunk bed | 81 × 40 × 61 | Assigned only to identified bunked rooms; none identified here. |
| XL twin mattress | 80 × 36; thickness unknown | The PDF's 6-inch callout belongs to the lifted-bed illustration. |
| Twin bunk mattress | 75 × 36; thickness unknown | Two per bunk assembly. |
| Desk with hutch | Web: 42 × 24 × 53; PDF: 42 × 26 × 56 | Source conflict. The example uses the PDF dimensions. |
| Desk chair | Estimated 19 × 21 × 32, with an 18-inch seat | Both halls list a chair without dimensions. The estimate uses the supplied room photos and worktop height. |
| Four-drawer dresser | 30 × 24 × 39 | Sources agree. |

The [offline furniture workflow](FURNITURE_GENERATION.md) uses the two supplied photographs for finishes and construction details. The lower bed in the empty room photo illustrates another setting. The default model retains the 30-inch support, 6-inch mattress and 27.25-inch clearance below the side rails used by the placement checks.

Room furniture quantities and placements remain illustrative. The app keeps source observations and confidence in the furniture definition; a room-specific occupancy or furniture assignment should be recorded only when supported by new evidence.
