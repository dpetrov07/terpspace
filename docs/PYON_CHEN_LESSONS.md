# Pyon-Chen lessons for the next hall

Pyon-Chen reached 271 plan-screened bedroom models from 446 Facilities records. This took repeated corrections because the initial workflow could trace rooms accurately once selected, but did not reliably discover **which** spaces needed tracing. The present catalog is the stable baseline; the [coverage ledger](PYON_CHEN_COVERAGE.md) retains the 97 unresolved records and review reasons.

## Discovery and use

- Most plan room numbers are vector outlines, not searchable PDF text. A text-only lookup missed bedrooms even though Facilities listed their IDs. The reviewed inventory and geometry admission gate then kept those missing rooms out of the catalog. For another hall, enumerate plan labels and enclosed spaces first, reconcile them against every Facilities ID, and leave unlocated IDs or open wall loops visible in a review queue.
- `900 RESIDENTIAL`, a room number pattern, a repeated footprint, or bedroom-sized square footage does not identify a bedroom. Pyon-Chen `x125/x148/x215` were study/common rooms, `x217` were lounges, `1207` had kitchen/service fixtures, and `1148` remains uncertain because of its open allocation boundary and unusual egress. Small `x123A` bathrooms connect to bedrooms but are not separate selector choices. Use corridor access, exterior window, closet, plumbing/casework, suite connection, and any explicit use evidence together. Record `bedroom`, `attached`, `common/support`, or `unknown` with a reason; withhold ambiguous spaces.
- Area is an independent warning. The `x123A` bathrooms differ substantially from Facilities even though their reviewed boundaries follow plan faces. Never calibrate the PDF or move a wall to force an area match. Equal areas may describe different shapes.

## Geometry and families

- Outer construction lines and local wall fragments created doubled exterior walls, cavities, and stray projections. The successful 1142-style approach follows the innermost usable perimeter. Missing door fragments, bathroom sharing, closet partitions, and asymmetric window bays need explicit trace decisions rather than later renderer guesses. See [room conventions](ROOM_MODEL_CONVENTIONS.md).
- Early template reuse relied on hand-seeded rooms and translation or matching wall IDs. Neighboring mirrored bays and repeated floors need transform-aware family comparison. A canonical family should make equivalent dimensions, openings, closets, and furniture consistent, while retaining each target's source evidence and door handing. Do not merge real differences merely because Facilities areas agree; Pyon-Chen `4135/4136` and `x207/x209` illustrate distinct geometry.
- Existing traces and source PDFs are the durable corrections. Derived traces may be regenerated after checking target vectors, but preserve native target coordinates, opening overrides, fixture fronts, and attached-room connections. The current Pyon-Chen generator remains opt-out from new hall development unless its own inputs change.

## Major milestones and remaining work

The catalog now covers 271 bedrooms, including first-floor 1115, 1121, and 1123; 1123 includes its separately numbered bathroom. The five `x217` lounges were removed after user classification. Complete illustrative single or double furniture sets now fit catalog rooms using shared wall-relative templates and clearance checks. Pyon-Chen still has 97 unresolved Facilities records, 258 pending source overlays, the attached-bathroom area-basis discrepancy, and no room-specific occupancy assignment. These are recorded for future targeted review, not a reason to reopen its catalog while adding Johnson-Whittle.
