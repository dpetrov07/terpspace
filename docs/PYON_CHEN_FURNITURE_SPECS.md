# Pyon-Chen furniture specifications

Checked against official UMD sources on **2026-11-16**:

- [Pyon-Chen Hall webpage](https://drf.umd.edu/facilities/residence-halls-communities/pyon-chen-hall), furniture list.
- [Pyon-Chen / Johnson-Whittle room furnishings PDF](https://drf.umd.edu/sites/default/files/2025-12/pyon-chen-johnson-whittle-room-furnishings.pdf), page 1. Rendered and read visually because extracted text omits several callouts.
- [Residence halls directory](https://drf.umd.edu/facilities/residence-halls-communities) is the starting point for later building-specific specifications; no other halls are populated now.

“Verified” means the value was checked against a publication. It does not mean an individual item was measured or assigned to room 2136. All dimensions below are in **inches**; the application converts them to meters.

| Stored definition | Published overall dimensions: length/width × depth × height | Other measurements / confidence |
| --- | --- | --- |
| Adjustable lifted bed | **85 × 39 × 36**, webpage and PDF | Webpage maximum under-bed clearance 30. PDF shows mattress base at 30 and illustrated mattress thickness 6. Agreement on overall size; actual adjustable setting unknown. |
| Single bed, PDF configuration | **81 × 40 × 38**, PDF | 38 is the tallest headboard; footboard 23, lower datum 12, upper headboard span 26. Mattress identity/thickness unknown. |
| Adjustable bunk bed | **81 × 40 × 61**, webpage | Bottom frame 49, top frame 12, under-bed clearance 11, two 36 × 75 mattresses. Mattress elevations and detailed joinery are not specified. |
| XL twin mattress | **80 × 36 × unknown thickness**, webpage | Keep thickness null. The 6-inch callout belongs to the lifted-bed illustration and is not a general specification for all XL mattresses. |
| Twin mattress, bunk variant | **75 × 36 × unknown thickness**, webpage | Two per bunk assembly. Do not copy the lifted-bed thickness. |
| Desk with hutch | **42 × 24 × 53**, webpage; **42 × 26 × 56**, PDF | **Conflict in depth and total height.** PDF also shows worktop 30, hutch height 26 and hutch depth 12. Neither publication is declared authoritative. |
| 4-drawer dresser | **30 × 24 × 39**, webpage and PDF | Sources agree. Drawer/handle details unknown. |

## Conflicts and interpretation

The webpage's **Single Bed** dimensions match the PDF's **Adjustable Lifted Bed**. The PDF's separately labeled **Single Bed** has the smaller 81 × 40 footprint and different headboard heights. These are retained as distinct definitions. The PDF alone does not establish that its smaller single bed is the same item as the webpage's 61-inch bunk assembly.

The illustrative desk uses the **PDF's 42 × 26 × 56** dimensions because that diagram supplies worktop and hutch geometry. Width is verified consistently; depth and height are marked `conflicting`. Both source observations remain in the data and visible UI notes. Choosing the PDF for the example does not resolve the discrepancy or prove that an assigned room has that desk.

The current example shows the adjustable bed in the raised position, using the webpage's XL mattress footprint and the PDF's 6-inch illustrated thickness. That thickness belongs to this schematic assembly only; the separate reusable mattress definition retains unknown height. Actual bed settings, mattress type/thickness, furniture configuration, quantities, and placement in 2136 are unconfirmed.

Bunk frame heights 49 and 12 are stored as stated, not treated as elevations at which mattresses should be placed. The webpage limits the bunk variant to Double Bunked rooms and states that Bedloft is only compatible in a Double Bunked room. No loft kit dimensions are given. No bunk variant is automatically inserted into the example room.

## Data and rendering

`src/data/buildings/pyon-chen/furniture.ts` contains the Pyon-Chen definition map and source registry; `src/data/furniture.ts` registers it for the shared renderer:

- Stable building-specific furniture IDs and `buildingId`.
- Numeric `dimensions` and named `measurements` in meters; unknown heights remain null.
- Selected original inch measurements plus per-source original dimensions, callouts, section/page and source URL. Source observations are never silently merged or overwritten.
- Confidence per overall dimension (`verified`, `conflicting`, `unknown`) and notes describing interpretations or example choices.
- Optional mattress reference/count; these describe a published assembly, not a room placement.

`FurniturePlacement` references `furnitureId`; it does not embed dimensions. Instance IDs, positions and rotations now come from separate checked templates across the 12-room catalog; see [layout notes](PYON_CHEN_FURNITURE_LAYOUTS.md). Quantities and configurations remain illustrative. Adding another dorm means adding its sources and definitions with their own IDs/building ID, then referencing them explicitly from a room layout when there is evidence.

The renderer uses the lifted bed's sourced size/base/thickness, the desk's PDF worktop/hutch dimensions, and the dresser's 39-inch height. User-provided room photos guide the light-oak panels, dark metal bed/desk frames, open hutch and plain four-drawer fronts; timber and frame thicknesses remain schematic. The bunk shows two illustrative tiers within its published overall envelope, without assigning measured mattress or platform elevations. Unknown standalone mattress heights render as footprints rather than invented volumes.

The apparent closet fixtures retain their traced floor footprints and front directions. Their shared visual now shows an open recess with white mounting rails, wire shelf and hanging rod, based on the user-provided closet photo. Shelf/rod heights and exact closet construction are illustrative, not published measurements. These visuals do not change collision geometry.

## Still unresolved

- Which desk specification applies to the actual item, and whether the two publications describe different stock.
- Which bed/configuration and mattress are assigned to room 2136, and at which adjustable height.
- General mattress thicknesses, detailed bunk/platform elevations, and actual room furniture placement/quantity.
- No chair dimensions or chair photo were supplied, so no chair model or placement was added.

The next useful evidence is a room-specific furniture confirmation or clarification of the desk discrepancy from Residential Facilities. No editing, persistence, external product catalog or scraping pipeline is part of this update.
