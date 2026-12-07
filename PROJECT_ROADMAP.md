# UMD Room Planner — Product, Architecture & Implementation Roadmap

> **Purpose:** A living, agent-readable specification for the UMD dorm/apartment room visualizer.
> **Status:** 271 plan-screened Pyon-Chen bedrooms in the room catalog, with a working browser-based furniture editor. Treat this document as an implementation guide, **not** proof that any feature exists in the repository.
> **Last updated:** 2026-12-07
>
> **Instructions to coding agents:** Read this document, then inspect the actual codebase before proposing changes. Repo code is the source of truth for current implementation; this file is the source of truth for intended scope and priorities. If they disagree, report the discrepancy instead of silently assuming either is correct.

---

## Floor-plan pipeline: next implementation plan — 2026-12-07

**Current baseline.** Pyon-Chen has 446 supplied Facilities spaces: 271 plan-screened bedroom models, 6 attached spaces, 72 reviewed exclusions, and 97 unresolved records. The inventory has 230 template-derived entries; 258 modeled bedrooms still have a pending source overlay. These are coverage and review counts, not verified occupancy or field measurements. Keep the existing PyMuPDF converter, reviewed JSON traces, target-vector checks, generated catalog, shared renderer, and furniture fitter. The next goal is to make those pieces work predictably for a second hall, with people deciding only unclear room use or drawing details.

### What works, and where Pyon-Chen needed repeated correction

| Existing strength | Remaining weakness and practical change |
| --- | --- |
| Facilities IDs and areas reconcile against the catalog in `coverage_report.py`; likely bedrooms without geometry now fail catalog generation. | Facilities `900 RESIDENTIAL` includes lounges, bathrooms, and support rooms. Pyon-Chen PDF labels are mostly vector outlines, so `plan_text_labels()` finds little and discovery rules rely on hand-written room-number patterns. Build a per-floor **space map** that assigns every plan label or enclosed region a room ID and a reviewed or provisional use. Reconcile plan spaces, Facilities rows, inventory, and catalog so an unmatched space or strong bedroom candidate is a visible work item. |
| `room_template.py` verifies translated target walls, openings, and some fixture vectors; `geometry_templates.py` shares 18 approximate planner families among 244 of the earlier 252 rooms. Raw traces and room-specific reported areas remain available. | Candidate families are still seeded by hand; translation and identical ordered wall IDs limit reuse across rotations, reflections, and neighboring bays. The 130 mm vertex/opening tolerance and 8 sq. ft. area tolerance can also hide a real difference. Rank candidates using orientation-independent wall/opening/fixture signatures, then check target vectors and record a canonical ID plus transform and measured differences. Keep a separate family when a bay, closet, door swing, window, or attached space differs. |
| `plan_geometry.py` joins selected vectors into a closed floor loop and checks opening spans. One shared Three.js renderer handles concave rooms, door/window cutouts, and attached bathrooms. | People still choose wall-face paths, bridges, openings, and fixture corners. Recent door fragments, duplicate bathroom walls, open closet/partition bands, and cabinet direction fixes show that topology inferred later in `RoomArchitecture.tsx` and `bathroom-placement.ts` is brittle. Keep path selection, but make boundary face, physical partition, allocation edge, shared wall, and opening ownership explicit in trace data where ambiguous; normalize coincident wall runs once before rendering. Use a small geometry check for loop closure, wall continuity, duplicate runs, solid partition joins, and opening placement. |
| Six attached bathrooms and apparent wardrobes can be modeled and furnished; `layouts.ts` now produces complete checked one- or two-set defaults for all catalog bedrooms. | Bathrooms still need hand-mapped parent doors and fixture symbols; their traced areas differ substantially from Facilities. Closet fronts and access are inferred, and bathroom fixtures are schematically moved from symbols by a room-bounds heuristic. Record parent connection, fixture kind/footprint/facing, closet opening side, and any partition edge in the reviewed trace. Continue reporting area differences without fitting geometry to Facilities. Use those recorded sides to place schematic meshes and reserve furniture access. |
| The furniture fitter reuses published Pyon-Chen dimensions, entry-relative templates, and collision/access checks; bounded search fills uncommon shapes. | Two apparent wardrobes are only an occupancy clue, and a valid layout is not proof of supplied furniture. Supply per-hall furniture definitions and an optional single/double assignment from housing data; otherwise label the one- or two-set result illustrative. Require a complete bed/desk/dresser set for each intended occupant when a layout is offered; flag rooms where no checked complete layout fits. |

### Implement in this order

1. **Make discovery exhaustive before tracing more rooms.** Add a small `space-map` output to `room_discovery.py`/`coverage_report.py`: propose enclosed regions from plan vectors and door gaps, attach searchable labels where present, and use OCR or a reviewed label-coordinate list for vector-drawn numbers. Reconcile those proposals with Facilities IDs and the inventory; show plan-only spaces, unlocated Facilities IDs, and enclosures without a confident label. Triage by entrance, exterior window, storage, plumbing/service symbols, and any official room-use data; area is only a warning. Carry explicit `bedroom candidate`, `attached`, `common/support`, or `unknown` status and a reason. For Pyon-Chen, use the existing 97 unresolved records as the first queue; do not promote them to bedrooms from number patterns alone. Make strong unmapped bedroom candidates fail the catalog gate with their IDs or plan locations. **Done when:** each PDF space and Facilities row has a map entry or an explicit unmatched/unknown item, and the report names every likely bedroom lacking a model.
2. **Find and verify room families before copying geometry.** Extend `room_consistency.py` to propose nearby and cross-floor matches under translation, quarter turns, and reflection, including wall lengths, opening/hinge roles, closet/front and attached-space topology. Use the existing target-native matching in `room_template.py` for admission, retaining target coordinates and explicit opening overrides. Store the chosen canonical family and transform in inventory or generated metadata; preserve each room's raw trace and area comparison. Review differences against a small per-feature tolerance and reject changed features rather than normalizing them away. **Done when:** adjacent Pyon-Chen near-matches are either intentionally grouped or documented as distinct, and a repeated room on a different floor can be generated without hand copying its path IDs.
3. **Move architectural decisions upstream of the renderer.** Add only the trace fields needed for wall/partition ownership and closet or bathroom opening direction. Update `plan_geometry.py` to emit continuous floor loops and non-overlapping physical wall runs, then simplify the renderer's special-case fills and shared-wall skipping as those semantics become available. Keep the current 5-inch interior and 1.25-inch exterior visual thicknesses labeled as estimates. Check representative straight, concave, full-width-opening, closet, and attached-bathroom rooms for solid joins, no duplicated walls, and no stray surfaces. **Done when:** those cases regenerate from traces without room-specific JSX fixes.
4. **Finish auxiliary spaces and complete layouts.** Reuse the existing attached-space schema for bathrooms, but record the parent door and fixture orientation explicitly and keep each space's independent Facilities comparison. Use the same explicit opening side for closet rack facing and furniture clearance. Keep the existing furniture templates and bounded fallback, adding hall-specific definitions and occupancy only when source data exists. **Done when:** each admitted bedroom has a checked complete illustrative or source-backed single/double layout, and any bathroom or closet uncertainty appears in the review queue instead of an arbitrary placement.
5. **Prove the workflow on one different hall.** Keep the Python geometry utilities shared; move Pyon-Chen paths, scale-bar locator, Facilities count, discovery rules, and generation output names out of the shared command path into a small per-building config/adapter. Run one documented command that reads that hall's PDFs, Facilities export, and review data, then emits its space ledger, traces, catalog, and exception list. Start with one representative floor and a repeated floor before scaling out. **Done when:** the second hall builds without editing Pyon-Chen source files or duplicating the converter, and missing/ambiguous rooms remain visible by ID.

**Review budget.** Review one source overlay per new family, plus every room whose target vectors, use, opening, closet, or attached-space connection differs. Work through the 258 pending Pyon-Chen overlays by family and exception, recording reviewed status in the existing inventory; do not claim all 258 are independently verified from a single family sample. Use the existing area comparison and targeted geometry/layout checks as diagnostics. Browser automation and screenshots are outside this plan.

---

### First-floor completion and lounge correction — 2026-12-07

The catalog now contains **271 bedrooms**: the previous 273 minus the five `x217` rooms, which the user confirmed are lounges/common spaces, plus first-floor bedrooms 1115, 1121 and 1123. The lounge records and source traces remain in the discovery inventory and coverage ledger as exclusions. Room 1123 includes its separately numbered bathroom 1123A through the existing attached-bathroom geometry and fixtures.

Rooms 1114 and 1115 use the innermost PDF wall faces for their exterior walls, following the single-outline approach used for 1142. Room 1114 remains a bedroom. Its two unidentified rectangles beside the exterior window are omitted as fixtures; the usable footprint follows their room-facing edges and the recessed window bay. The revised trace is 207.99 versus 207 Facilities sq. ft. The prior 1119 trace lay one bay over 1121, so its native first-floor coordinates were corrected before 1121 was added. The remaining 1123A bathroom area difference (100.62 traced versus 77 Facilities sq. ft.) reflects an unresolved Facilities area convention; the source boundary was not adjusted to match it. Source overlays and unreviewed Facilities spaces remain open as described in the [coverage report](docs/PYON_CHEN_COVERAGE.md). No browser or screenshot validation was performed.

### Prior confirmed-room coverage pass — 2026-12-07

The catalog retains its previous 252 bedrooms and adds 21: 16 on floor 1 (`1105`, `1107`, `1110`, `1112`, `1114`, `1118`, `1119`, `1135`, `1137`, `1139`, `1141`, `1143`–`1147`) and `x217` on floors 2–6. The repeated `x217` room crop contains the same 353 straight PDF vectors on all five floors; its traced area is 294.90 versus 294 Facilities sq. ft. First-floor offsets and end returns use distinct source traces. `1114` has a 214.73-versus-207-sq.-ft. plan/Facilities difference requiring manual source review; no dimensions were changed to fit the area.

User-reviewed `x125`, `x148` and `x215` are study/common rooms, not bedrooms. `1108` is non-bedroom support, and the first-floor 1200 wing is excluded from the bedroom selector; most exact support subtypes remain unverified. The two confirmed first-floor bedrooms `1121` and `1123` are **not yet modeled**. Their shared wall and the `1123A` bathroom door/boundary differ from the upper-floor shape, and a copied trace would misrepresent the bathroom connection. Their identities remain in the coverage ledger as geometry-pending bedrooms. The catalog is therefore 273, not the 275 requested.

The shared layout generator now supplies every catalog bedroom with a complete checked default: one bed, desk and dresser for one-set rooms, and two of each for two-set rooms inferred from two apparent closets. It uses existing templates first, then a bounded placement search with the same floor, door, storage and collision checks. Exact room occupancy remains unverified; saved custom furniture and storage keys remain intact. The root discovery problem is vector-drawn room labels without an ID-to-space map, followed by a reviewed-native-trace admission gate; broad Facilities use codes and translation-only template reuse compound it. A future hall should map numbered architectural spaces to their doors, windows and fixtures, rank repeated shapes across transforms, and surface confirmed bedrooms without geometry as generation gaps. This pass did not redesign the discovery pipeline. See [coverage details](docs/PYON_CHEN_COVERAGE.md).

---

## 1. Product vision

Build a web-based room planner for University of Maryland students so they can **see a reasonably accurate 3D model of their dorm or apartment before moving in**, understand usable space, rearrange furniture, and eventually preview additional furniture/products at real-world scale.

### Primary user story

> As a UMD student moving into a dorm, I want to choose my room, inspect its layout, move furniture around, and check whether additional items fit, so I can plan my room before arriving in person.

### End-to-end target user workflow

1. **Choose a room:** University → residence hall/building → room type → optionally floor and exact room number (only where a verified mapping exists).
2. **Inspect:** Open a 3D room model with correctly scaled walls, openings, furniture, measurements, and orbit/pan/zoom controls.
3. **Arrange:** Select furniture, drag it across the floor, rotate it, and receive clear feedback when an attempted placement is invalid.
4. **Customize:** Add/remove permitted items, starting with generic furniture; later browse a real-dimension product catalog.
5. **Save:** Preserve one or more arrangements and load them later; eventually share with a roommate.
6. **Plan purchases (later):** See fit warnings, basic dimensions, product details, and optional external shopping links.
7. **AI-assisted suggestions (much later):** Suggest layouts based on constraints/preferences; human user retains control.

**Core value proposition:** This is a **room planning tool**, not merely a 3D tour. Accurate geometry, usable furniture manipulation, and reliable fit checks matter more than photorealism.

---

## 2. Starting state and known gaps

### Known from the current repo summary

- Stack: **Next.js, React, React Three Fiber, Three.js**.
- Renders **one Pyon-Chen double**.
- Basic rectangular room with walls, door, window, and simple bed/desk/dresser shapes.
- Supports camera **orbit, pan, and zoom**.
- Room dimensions/opening positions are **placeholders**.
- Furniture positions are **hardcoded and fixed**.
- No room picker, editor, persistence, or catalog.

### Agent verification required

Before coding, identify actual source files for:

- Page entry point and 3D canvas/scene setup.
- Room and furniture rendering components.
- Camera controls, units, axes, transforms, and geometry assumptions.
- Existing models/assets, styles, types, data sources, and storage.
- Build/test/lint scripts and dependency versions.

Do **not** invent repo-specific paths or claim features are implemented until verified.

### Furniture layout update — 2026-11-17

All 12 likely-bedroom candidates now have an illustrative one-set default (bed, desk and dresser). Five larger shapes also offer a checked two-set example, and eleven rooms offer a mirrored one-set example. Quantities never establish occupancy. The existing room/PDF selectors continue working; furniture is initially visible and a layout selector chooses only checked examples.

A small entry-relative template fitter reuses official furniture definitions and separate placement objects. It checks concave containment, solid overlaps, door approaches/swings, window spans, inferred closet access, a 30-inch main aisle/desk-front allowance and 24-inch drawer/storage access. Room 2123 needs a one-set corner arrangement; 1142 and compact rooms do not fit the current two-set template. No drag editing, saving, product catalog or optimizing planner was added. See `docs/PYON_CHEN_FURNITURE_LAYOUTS.md` for assumptions and checks. Pending source overlays remain pending; browser visual verification was skipped.

### Facilities room-area update — 2026-11-17

The user-supplied UMD Facilities list is stored as 446 exact room-number/area pairs in `floor_plans/pyon-chen-facilities-areas.json`, including leading zeros and letter suffixes. The original source and measurement basis have not been independently inspected. Its common `900 RESIDENTIAL` code is not a bedroom assignment: 1207 remains excluded on kitchen-like plan evidence; 1148 remains uncertain and withheld; 1102 is a plan-labeled lounge; 2123A has bathroom fixtures; and 2204 has service-appliance evidence despite its ordinary 221 sq. ft. area. Size prompts review but does not decide use. The five `x239` rooms are 37 sq. ft. with a distinct Director organization assignment and need plan-use review.

The existing pipeline now attaches a room's own Facilities area to reviewed traces and compares it with independently extracted geometry. All 12 likely-bedroom candidates have matches, from −0.12% to +0.88%; no dimensions or scale were fitted to area. Equal area and matching room-number suffixes suggest possible repeated templates, while a reported-area mismatch stops template copying for review; target PDF walls/openings and room use still need separate checks. `room_pipeline.py areas [ROOM]` exposes size review flags and possible repeated suffixes. Five reused source-overlay reviews remain pending. **Next:** finish those overlays, inspect the original Facilities area convention, and get room-use assignments before expanding the catalog.

### Auxiliary-space and complete-room update — 2026-11-17

All 18 Facilities records under 40 sq. ft. now have floor-plan-use reviews. The 11-sq.-ft. `1102A` is lounge service; the four 19-sq.-ft. `x115` rooms sit in TE/CU service clusters. These are excluded from the bedroom selector. The five 19-sq.-ft. `x202A` spaces open toward large `x202` rooms whose use is unresolved; the five 37-sq.-ft. `x239` rooms have separate corridor/service-edge doors beside TE rooms; and `1235D/F/G` are small compartments in the 1235 suite cluster without a verified exclusive bedroom parent. Those remain uncertain and are withheld. The plan also shows a direct bathroom door from 1123 into 1123A, but 1123 is not yet modeled. `1235C` has bathroom-like fixtures with unresolved parent access. Size alone made no classification.

Five reviewed `x123` main rooms (floors 2–6) now render their separately numbered `x123A` bathrooms in the same 3D model. Parent links are explicit in the source index. Each bathroom has a scale-derived floor and walls, a shared connecting door, and schematic sink/vanity, shower and toilet symbols. Reuse on floors 3–6 checked the native bathroom wall, door-leaf and fixture vectors and visually reviewed each source overlay; the catalog now contains 16 likely-bedroom candidates. The main-room 214.10-versus-214-sq.-ft. comparison stays separate from the bathroom 101.04-versus-78-sq.-ft. comparison. The bathroom mismatch (+29.54%) remains flagged; no geometry was fitted to reported area. Closet recesses remain in the main-room outlines, with unknown-height partitions drawn only as floor lines. **Next:** resolve the bathroom area basis/boundary discrepancy, then finish five older pending overlays and obtain independent room-use assignments.

### Furniture editor and model update — 2026-11-17

Current work shifts to the existing 16 room models; floor-plan extraction and catalog growth are paused. Furniture can be selected, dragged on the floor, rotated 90 degrees and reset to the chosen example layout. Invalid placements stay at the last valid position. The shared check uses the main-room polygon, existing furniture, fixture footprints and door approach areas, so irregular floors and attached bathrooms remain outside furniture placement. Orbit controls pause during a furniture drag. Edits are local to the selected room/layout and are not saved. The bed gained a mattress and pillow, the desk a shelf, and the dresser visible drawers and handles; official overall dimensions remain unchanged. Traced closet recesses now use approximate 72-inch partitions, and inferred storage footprints have schematic cabinet fronts. Their real heights, doors and use remain unverified.

The `x123A` bathroom area mismatch (101.04 traced versus 78 reported), uncertain suite/auxiliary classifications, and five older pending source overlays stay documented for later work. **Next:** have a person try dragging and rotating in compact, concave and bathroom-attached rooms; adjust only concrete interaction or visual issues they find. Saving, shopping and new rooms remain deferred.

### Room coverage and selector update — 2026-11-17

The catalog now has **38 plan-screened bedroom candidates: 3 on floor 1 and 7 on each of floors 2–6**. This adds 22 models to the previous 16. The existing template pipeline reused reviewed 2103, 2119, 2136 and 2138 shapes across missing floors, plus the translated 2136 shape for `x142` and `x231`. Target PDF walls and opening vectors and each room's own Facilities area were checked; `x231` needed recorded target door/window coordinates rather than a literal opening copy. Its floor-2 source overlay and the 2142 overlay align with the room labels and drawn walls. **25 catalog source overlays remain pending**, including five from before this batch. All main-room area differences remain below 1%; none was resized to match Facilities.

The selector now groups modeled rooms by floor, switches directly between room numbers, and keeps the existing drag, rotate and reset controls. Other Facilities records are listed in a collapsed unavailable section, without treating `900 RESIDENTIAL` as bedroom proof. Measurement and source notes remain accessible but out of the main workspace. No app/browser verification was run at the user's request.

Coverage is still far short of nearly every bedroom: 38 models are available, while many of the 446 Facilities records are auxiliary, shared, or not yet screened. The `x123A` bathroom remains 101.04 traced versus 78 reported (+29.54%); the source overlay shows the selected bathroom boundary on drawn finished faces, but the Facilities area basis or allocation is unresolved. Keep its geometry and fixtures as drawn. Rooms 1148 and the previously flagged service/auxiliary spaces remain withheld. **Next:** trace one representative of each remaining bedroom shape on floor 2, then reuse it across floors 3–6 only where target walls, openings, labels, and room use check out. Review pending source overlays and the `x123A` area convention alongside that expansion.

### Furniture editing and shared-room defaults — 2026-11-17

Catalog expansion is paused at 38 candidates. Where the existing two-set template passes the floor, door, closet, window and access checks, it is now the starting layout: two published-dimension adjustable beds with Twin XL mattresses, two desks and two dressers. Smaller or irregular rooms retain a checked one-set layout. These are illustrative planning arrangements, not verified occupancy or room assignments; the existing layout picker and editor remain available.

Rotation now offers explicit left/right 90-degree buttons. It first tries the current center, then small nearby offsets up to 12 inches using the editor's existing wall, furniture, fixture and doorway collision check. A turn with no valid position leaves the furniture where it was and explains what to do. Built-in storage footprints now show opaque cabinet bodies, paired front panels, trim and handles, while keeping their traced widths/depths and approximate 72-inch height. Door style, exact height and closet use remain unverified. **Next:** user app review of rotation and cabinet orientation in representative compact, two-set and attached-bathroom rooms; adjust concrete issues found there.

### Wardrobe footprints across the catalog — 2026-11-17

The mismatch came from source data: 2136 and its copies had explicit storage fixtures, while the other base bedroom traces retained only short, unknown-height partition walls. The traced plan notes identify ordinary closet or wardrobe recesses in 1109, 1111, 1142, 2103, 2119 and 2123. Those six base traces now carry approximate built-in footprints bounded by their drawn recesses and enclosing room edge, plus a cabinet-front direction. The existing template conversion copies these to matching floors. All 38 current catalog models now have one or two fixed wardrobe fixtures; the shared cabinet mesh rotates its fronts to face the room for side-oriented and mirrored shapes. Furniture placement uses the same fixture footprints as collision obstacles.

These are plan-supported apparent wardrobes, not measured cabinet assemblies. Door style and height remain schematic; 2123's side recess and first-floor storage use still warrant in-person confirmation. Other unmodeled or uncertain rooms were not assigned closets. No room geometry or Facilities area was altered to make a cabinet fit.

### Further bedroom coverage and wardrobe-based defaults — 2026-11-17

The catalog now contains **58 plan-screened bedroom candidates: 3 on floor 1 and 11 on each floor 2–6**. Twenty upper-floor models were added from four new source shapes: `x134` and `x140` have small but real width/opening differences from 2136; `x137` and `x139` are mirrored across the corridor with their own wall, door, window and closet coordinates. Native PDF wall and opening vectors were checked for each target floor, and the new main-room area differences are between −0.80% and +0.24% against each room's Facilities record. No drawing was resized to match area. The source overlays for these 20 and 25 older catalog entries remain pending; their exact bedroom/use assignments are not official.

The starting furniture arrangement now follows the **apparent wardrobe count**: one wardrobe prefers one bed/desk/dresser set; two wardrobes prefer two sets if the existing floor, door, storage and access checks accept them. This is an occupancy assumption, not a verified assignment. Room 1142 has two apparent storage footprints but no checked two-set arrangement, so it retains one set and needs manual review rather than an overlapping second set. The editor, alternate checked layouts and reset remain available. Room-use exclusions and uncertain auxiliary spaces are unchanged.

The 446 Facilities records are not a bedroom denominator; many entries are service, shared or unclassified. The remaining upper-floor room shapes require new traces or explicit room-number/use evidence before catalog admission. **Manual inspection:** check the new `x134`, `x137`, `x139` and `x140` room labels and source overlays, wardrobe orientation and furniture fit; confirm 1142's storage/occupancy; resolve the existing `x123A` bathroom area discrepancy. The website and visual UI were not opened for this update.

### Building-wide Facilities ledger and vector expansion — 2026-11-24

The catalog now has **158 plan-screened bedroom candidates: 3 on floor 1 and 31 on each of floors 2–6**. Twenty additional floor-2 bedroom shapes (`2105`, `2107`, `2109`, `2111`, `2121`, `2135`, `2141`, `2143`, `2145`, `2209`, `2211`, `2213`, `2226`, `2227`, `2228`, `2229`, `2230`, `2232`, `2233`, `2235`) were derived from existing traces with bounded matching to the target PDF's actual wall, opening and apparent wardrobe vectors. The matching allowance is recorded per trace (at most 2 PDF points); target coordinates replace the source coordinates. Eight source/target pairs had different reported areas and were admitted only after their target-native traced area differed by at most 2% from that room's own Facilities value. All 80 corresponding upper-floor rooms passed the pipeline's exact vector and area-template checks. The models retain the existing furniture editor and floor selector, which now groups room numbers by hundred range. No website, screenshot, source overlay or other visual review was performed.

The [coverage report](docs/PYON_CHEN_COVERAGE.md) accounts for every one of the **446** supplied Facilities records: **158 modeled bedroom candidates, 6 reviewed attached spaces, 8 reviewed exclusions, and 274 unresolved records**. Five attached `x123A` bathrooms are in modeled parents; `1123A` remains linked to unmodeled `1123`. Unresolved records include 15 previously reviewed uncertain cases and 259 records without a completed use/geometry review. These are not presumed bedrooms or excluded spaces. The 446 Facilities residential code remains a mixed-use denominator, and no official bedroom or occupancy assignments are available.

**Coverage remains incomplete.** Distinct central-row, end-room, first-floor and other upper-floor footprints did not pass template reuse and still need native traces and plan-use decisions. The new models' source overlays and several area discrepancies (up to +1.62% against the supplied Facilities figures) require manual review; the existing `x123A` bathroom area-basis discrepancy remains open. Continue with those shapes, connected `1123A`, and independent room-use records. Do not copy geometry to the remaining records solely to increase the modeled count.

### Repeated compact-room expansion — 2026-11-24

The ledger now has **208 plan-screened bedroom candidates, 6 attached spaces, 22 exclusions and 210 unresolved records**, totaling all 446 Facilities spaces. Fifty bedroom candidates were added on floors 2–6: `x101`, `x102`, `x104`, `x106`, `x108`, `x110`, `x144`, `x146`, `x234` and `x238`. Five hand-selected floor-2 traces cover distinct compact top-row, opposite-corridor and side-wing shapes. The existing translation pipeline checked target-native wall, door, window and apparent wardrobe vectors on each copied floor and retained target coordinates. Facilities area differences for the new models range from −1.64% to +2.06%; the `x101` +2.06% difference and its 0.34-PDF-point drafted corner closure need manual review. Geometry was not resized to match Facilities.

Fourteen previously plan-reviewed non-bedroom auxiliaries were moved out of unresolved: the fixture-marked `1235C` bathroom, small `1235D/F/G` compartments, five `x202A` compartments and five `x239` service-adjacent enclosures. Their exact use or parent assignment still needs review where recorded; none appears in the bedroom selector. The unresolved groups are now broken down by floor and Facilities area in [the coverage report](docs/PYON_CHEN_COVERAGE.md). Repeated `x112` and `x147` layouts were withheld after distinct boundary or area checks failed. Small `x126–x133` and `x218–x225` clusters, large `x201/x202` spaces, other end rooms and the first floor need separate plan-use and geometry work. All 208 models retain the existing furniture layouts and editor. Source overlays and website visuals were left for manual inspection as requested.

### Application focus — 2026-11-24

Room extraction is paused at 208 candidates. The site now opens with a minimal room preview and one **Explore Rooms** action. The editor has a larger 3D viewport, floor/room/layout selection, a compact furniture list, add/remove controls using the existing published Pyon-Chen definitions, and 90-degree rotation. Added items use the existing footprint, fixture and door checks to find a clear starting position; the same checks still reject blocked moves. Room geometry and furniture dimensions were not changed.

**Save layout** writes versioned placements and the selected starting-layout ID to browser `localStorage`, keyed by room ID. Returning to a room loads its saved layout; malformed/incompatible data falls back to the starting layout. **Reset** restores the selected starting layout and removes that room's saved data. Saving is explicit and stays on the current device. Changing the starting layout makes an unsaved edit. This is one saved arrangement per room; a generic product catalog and cross-device sharing remain later work.

TypeScript and the normal production build checks passed. The generated room catalog and coverage JSON are ignored artifacts; `predev`, `prebuild` and `pretypecheck` are configured to regenerate them when missing from tracked PDFs, traces and inventory. No staged deletions were present in the working tree during this update. An extra missing-file generation check was stopped at the user's request, and both files were restored. Website and screenshot review were intentionally left to the user. Manually check drag, rotation, add/remove, save/reload/reset and room switching, especially in compact and concave rooms.

### Room editor usability — 2026-12-05

Room extraction remains paused at 208 modeled candidates. The 3D camera now fits each room's complete bounds (including attached spaces) to the viewport and refits on resize. The room picker uses floor buttons and a searchable list of modeled room numbers on that floor. The furniture panel keeps selection, two 90-degree turn actions, removal, add, save and reset in a shorter flow; the item size and instructions no longer repeat throughout the panel. Lighting, wall visibility and floor contrast were adjusted without changing geometry or furniture dimensions.

Moving or turning furniture now shows the requested position even when it overlaps another item or crosses the main-room boundary. A blocked item has a red footprint and outline. The user can keep moving or turning that item, or use **Revert placement** to restore its last valid placement. Until resolved, other furniture, layout and room controls, hiding furniture, reset and save are disabled; navigation from the editor is guarded. Existing saved layouts remain version 1 and still load through the same validation. TypeScript and production build checks passed. Website and screenshot inspection were intentionally skipped. **Manual review:** check camera fit at wide and narrow viewport sizes, rotation and recovery near walls/other furniture in compact and attached-bathroom rooms, floor search, browser back behavior while a placement is blocked, and save/reload/reset.

### Home room selection — 2026-12-05

The home screen now uses a viewport-filling split layout based on the supplied reference: room selection on the left and the existing lightweight 3D room preview on the right. Purple controls show the only modeled residence hall, modeled floors, and room numbers filtered to the selected floor. **Start Planning** opens the existing editor with that exact room selected through the URL; the editor's furniture, geometry, and persistence logic are unchanged. The home page has no extra sections or footer. Browser and screenshot review were intentionally skipped; manually inspect proportions at desktop and small screens, selection-to-editor routing, and the room preview.

### Full-screen room editor — 2026-12-05

The editor now uses the home screen's purple visual language in a viewport-filling canvas-and-sidebar layout. A compact bar shows the selected room, a guarded **Change Room** link and save state; room selection remains on the home screen. Floating canvas buttons switch between perspective and top-down views or reset the camera. The sidebar keeps item selection, 90-degree rotation, blocked-placement recovery, add/remove, explicit save and reset; the existing starting-layout and furniture-visibility controls remain in collapsed room options. The room model, placement checks, red invalid state and versioned per-room localStorage logic are unchanged. TypeScript/build checks passed; browser and screenshot review were skipped. Manually inspect view switching, camera reset, drag/invalid recovery, save/reload and sidebar fit at narrow or short viewports.

### Furniture mesh and selection cleanup — 2026-12-05

The shared desk model now uses four legs and a rear modesty panel under the worktop, plus a back behind its hutch; this replaces wall-like side slabs while keeping the published 42 × 26 × 56-inch outer dimensions. Dressers gained a contrasting top surface within their existing 30 × 24 × 39-inch envelope. These construction details remain schematic. Valid selection now uses a light purple footprint and outline; red remains the blocked-placement signal. Room geometry, placement logic, interactions and saved layouts are unchanged. Browser review was intentionally skipped; manually inspect desks and dressers from all sides and at 0°, 90°, 180° and 270° in several rooms.

### Furniture stability and drag correction — 2026-12-05

The dresser body now stops beneath its top cap, and its top drawer fronts stop below that cap; desk hutch sides and back stop under the top shelf, while its middle shelf fits between the back and front. These remove coplanar or intersecting visible surfaces without changing outer dimensions. Ordinary dragging now rejects blocked positions and keeps the last valid placement. The pointer offset rebases at a collision so moving away responds immediately. Only rotation may create a temporary red invalid placement; that item can still be dragged or rotated to a valid pose or reverted. The existing polygon, fixture, doorway and furniture checks remain the source of placement decisions. No browser or screenshot verification was performed; manually inspect desk/dresser surfaces and drag against walls, closets, door approaches and furniture in compact or concave rooms.

### Furniture appearance and open closets — 2026-12-05

User-provided Pyon-Chen room and closet photos now guide the shared mesh colors and simple construction: light oak with dark rails on beds, dark metal desk frames with oak worktop and hutch shelves, and plain oak dresser drawers. The bunk is a two-tier schematic within its published outer dimensions; its platform heights are illustrative because component elevations are unresolved. Apparent closet fixtures now show open white mounting rails, wire shelf and rod instead of cabinet bodies, fronts and handles. Existing official outer furniture sizes, traced closet footprints/orientations, placement checks, saving and room catalog data are unchanged. A desk chair was left out at the user's direction because no official chair photo or dimensions were available. Browser visual review was skipped; inspect furniture and closet orientation in representative rooms and view angles.

### Material, lighting, and closet orientation pass — 2026-12-05

The shared furniture meshes now use a local 1K CC0 [Poly Haven Oak Veneer 03](https://polyhaven.com/a/oak_veneer_03) color texture with restrained light and warm oak tints; upright bed posts turn the grain vertically. Matte mattress and dark metal materials remain simple. The viewer uses lower ambient fill, warm directional light, and a 1024-pixel shadow map for furniture shadows on the floor. Wall opacity is lower so foreground walls wash out the room less. Closet rack orientation now checks which side of each traced fixture opens into the room polygon and corrects source-facing tags when they point into a wall; ambiguous openings keep the source tag. Furniture dimensions, collision footprints, room data, controls, and saved layouts are unchanged. Browser visual review was intentionally skipped; manually inspect wood scale, shadow strength, wall visibility, and closets in mirrored, rotated, and compact rooms.

### Furniture finish and starting layouts — 2026-12-05

Bed posts, desk tops, dresser tops and drawer fronts now use warmer, darker oak tints closer to the dresser sides. The dresser has wider drawer gaps over a recessed dark reveal, using one additional thin panel. Starting templates pull side-wall furniture one inch closer to the wall. A new wall-aligned one-set candidate puts the bed at the far end, desk midway, and dresser nearer the entrance when the existing clearance checks allow it; rooms that do not fit retain their previous checked arrangement. The two-set template keeps its existing order because the alternative tested against the current room and access clearances did not fit. All 208 modeled rooms still have a valid default; stable layout IDs and room-specific saved data remain unchanged. Browser visual review was skipped; inspect drawer definition and representative compact, mirrored, and two-set layouts manually.

### Room scene polish and cutaway walls — 2026-12-05

Walls now render opaque with visible thickness. A wall on the camera side of the room hides during orbiting, leaving a low cut edge; door gaps stay open, and narrow baseboards define the remaining walls. These trim pieces are visual details, not measured architecture. Daylight now aims at each room's center with a soft shadow map, lower ambient fill, and furniture receiving shadows. The existing local oak texture also adds restrained grain to the gray floor; mattresses use a matte fabric sheen and metal frames share one rough dark material. No post-processing or new dependencies were added. Room outlines, furniture sizes and positions, placement checks, orbit controls, and saving are unchanged. Browser review was skipped; manually inspect wall transitions, door openings, floor texture scale, and shadows in compact, concave, and bathroom-attached rooms.

### Camera and furniture finish polish — 2026-12-05

The editor's existing canvas controls now include a cutaway/transparent wall toggle. Transparent mode keeps the full walls at low opacity; cutaway remains the default. The perspective camera sits lower and looks farther along room depth, while top-down mode and reset still use the same fit logic. Slightly more ambient fill and softer daylight reduce shadow contrast. The Twin XL mattress has lightly rounded edges within its existing dimensions, the four dresser drawer gaps read darker, and closet tracks, wire shelf and rod use restrained gray metal contrast against white walls. Room geometry, furniture measurements, placement logic, saved layouts and the editor panel are unchanged. Browser review was skipped; manually inspect wall modes, camera framing, shadows and furniture details in several room shapes.

### Wall and floor surface finish — 2026-12-05

The main-room walls now use the fine normal detail from [Poly Haven White Plaster 02](https://polyhaven.com/a/white_plaster_02) over a clean off-white painted base; the color photo was too gray for the intended interior. Wall panel UVs follow their actual lengths and heights, so the 1-meter plaster detail does not stretch over short or long segments. The main floor uses local 1K color and normal maps from [Poly Haven Laminate Floor 03](https://polyhaven.com/a/laminate_floor_03), repeated at its approximately 2.1-meter source scale with restrained roughness and normal strength. A 2-centimeter visual slab below the existing floor plane gives the perimeter a defined edge; the measured floor surface stays at its original height. All three new maps are local CC0 JPEGs shared across rooms. Cutaway/transparent walls, baseboards, furniture, controls, dimensions, collisions and saving remain unchanged. Browser visual review was skipped; inspect wall texture subtlety, floor color and repeat scale, slab edge, and room visibility manually.

### Thin walls and cooler floor — 2026-12-05

The wall renderer now extrudes one continuous surface per traced wall, with the existing door notches and window holes, instead of assembling many visible boxes. Its interior face stays on the measured wall line; the outward visual thickness is capped at 1.25 inches. Baseboards are slimmer and sit on the room side of the wall. Camera-facing walls now fade to 24% opacity rather than disappear; other walls stay opaque. The existing wall toggle switches between this adaptive view and making all walls translucent. The clean off-white plaster normal finish remains, while the laminate floor receives a cooler gray tint, slightly softer normal detail and higher roughness. No room footprints, openings, closet fixtures, furniture, placement checks or saved layouts were changed. Browser visual review was skipped; inspect corners, opening edges, camera-side fading and floor color manually.

### Window detail and photo-guided double defaults — 2026-12-05

The flat blue window panels are replaced by recessed glass, slim frame rails and simple interior blind slats. Every frame uses its traced opening width, height and wall position; the photographed window is appearance guidance only. A shared two-set template now tries beds lengthwise against opposite side walls near the window, desks against those walls with their work surfaces facing the center aisle, and dressers farther toward the entrance with drawers facing inward. The existing layout validator accepts it in 125 of 208 modeled rooms; the remaining rooms keep their collision-safe one-set/corner alternatives. The existing two-set layout ID and item IDs remain stable, and room-specific localStorage layouts continue to load without being overwritten. Darker trim and a cooler gray floor tint better match the supplied room photo. Furniture dimensions, traced geometry, closets, editor interactions and saving code are unchanged. Browser visual review was skipped; inspect window frame/blinds, mirrored room orientation, entry/closet clearance and floor tone manually.

### Closet openings and layout audit — 2026-12-05

The shared closet rack now faces the accessible side of the traced footprint, preferring its longer opening when an old front tag also points into the polygon. This corrects mirrored and rotated closet racks without editing floor-plan coordinates. Default layout storage clearance uses that same direction, so the shared bed/desk/dresser templates do not treat a closet's back as its entrance. Exterior-facing wall extrusion extends through convex joins, closing visual corner gaps at closet partitions while keeping the measured interior wall line, doors, windows, and room polygon intact. A shared compact-room variant moves the dresser toward the entrance in `x234` on floors 2–6; it fits without changing furniture size or blocking the closet. All 208 starting layouts pass the existing placement validator: 125 two-set photo-guided arrangements and 83 one-set alternatives. The older one-set corner fallback remains in `x123` on floors 2–6, where the new variant does not fit; room 1142 has two apparent closets but only one checked furniture set. These six rooms need manual arrangement or occupancy review. Closet access and partition heights are still plan-based estimates, and saved per-room layouts are unchanged. No browser or visual testing was performed.

### Closet exterior seam correction — 2026-12-06

The earlier corner extension left a short slit where a three-segment closet partition interrupts an otherwise straight exterior wall. The shared renderer now fills only that short outer span with a solid wall segment, using the existing wall height and outward visual thickness. It leaves the interior closet recess, floor polygon, openings, and furniture collision geometry untouched. The pattern occurs at 334 closet partitions across the modeled catalog; the five wider `x123` side-hall recesses do not match and remain unchanged. Visual review is pending.

### Solid closet partition correction — 2026-12-06

The short exterior span still left a hollow channel visible from above. For the same 334 narrow three-segment closet partitions, the renderer now replaces the three enclosing surfaces and short exterior cap with one full-height solid wall block. Its bedroom-facing edge stays on the traced partition line, and its outer edge meets the adjacent exterior wall thickness. The five `x123` side-hall partitions are a different shape and retain their traced walls. Floor-plan and furniture coordinates, collision footprints, openings, and saved layouts remain unchanged. Manual visual inspection is pending.

### Catalog rendering and default-layout audit — 2026-12-06

The 208 catalog rooms all use the same room, window, closet, furniture, and material components. A data audit found one mapped entrance and one valid, room-sized window opening per room, 334 modeled closet fixtures matched by 334 solid closet wall fills, and no invalid default furniture layouts under the current placement validator. Closet racks use the same interior-facing direction as layout clearance. The initial perspective camera now follows each room's traced entrance wall rather than a fixed global direction; switching rooms also resets the orbit controls to that view. The five `x123` side-hall partitions remain distinct from the narrow closet wall channels and need manual visual review, as do room occupancy and furniture quantities inferred from apparent wardrobes. Existing room measurements and saved layouts were not changed.

### Geometry and opening consistency follow-up — 2026-12-06

A catalog-wide data check found 208 continuous main-room wall loops, openings within their assigned walls, accessible-side choices for all 334 closet fixtures, and valid starting layouts under the current validator. The wall returns in 1109 and 1142 are orthogonal in the reviewed trace data; 1142's stepped window bay and column returns are retained pending direct PDF visual review. The shared door model now derives the closed-leaf direction from its hinge position; the extraction converter does the same. This corrects ten `x234`/`x238` generated door leaves whose old direction flag contradicted their hinge and opening spans. Window glass has slightly more contrast inside the existing traced opening. Same-suffix, same-reported-area `x111` rooms differ by 2.59 sq. ft. of traced geometry between floor 1 and upper floors; these remain unchanged pending source-overlay review. The full source-PDF pipeline regenerated all 208 catalog rooms and two excluded comparison samples, passing its PDF checksum, target-vector, opening, and Facilities area checks. It now caches repeated floor-plan page/vector reads during a build. Generated files are ignored by Git and regenerated by the existing scripts. Manually inspect 1109, 1142, 2108, the `x234`/`x238` doors, `x111` floor differences, and the five `x123` side-hall partitions.

### Repeated-room geometry comparison — 2026-12-06

The new read-only `scripts/room_consistency.py` compares footprint vertices, opening centers/widths, and fixture positions/sizes under translation, quarter turns, and reflection. Its report finds 40 exact families covering 205 of 208 rooms; these are already normalized by the existing template/target-vector pipeline, so no room coordinates were changed. The first-floor 1109, 1111 and 1142 plans are distinct from their upper-floor suffixes. Near pairs including 2136/2140 and 2103/2105 retain target-native wall faces because the source vectors differ; Facilities rounded area alone does not establish equality. See [the consistency report](docs/PYON_CHEN_GEOMETRY_CONSISTENCY.md) for measurements and pending source-overlay review.

### Entrance-relative camera presentation — 2026-12-06

The viewer uses the traced room/attached-space footprint for camera bounds, never furniture or door-swing meshes. Representative exact copies (2136/4136/6142 and 2101/3101) have identical bounds, height, entrance outward vector and FOV; there is no room-level scale or rotation. The initial fit now runs before paint and resets camera zoom as well as position on room/view changes. Orbit controls are already keyed by room ID, view and reset action so they do not carry a previous target. Daylight now follows the entrance frame instead of fixed world +X/+Z, which otherwise changes shading on rotated or mirrored rooms. Room geometry, layouts and saved data remain unchanged; manual visual review is pending.

### 4135 versus 4136 preview comparison — 2026-12-06

These adjacent rooms are not an exact or mirrored pair in the consistency report. 4135 belongs to the `2135` source family (220 sq. ft. reported); 4136 belongs to `2136` (221 sq. ft. reported). Their traced footprints are 3.382028 × 5.999535 m and 3.442498 × 6.034090 m, a 60.47 mm width and 34.56 mm depth difference; traced areas differ by 5.104 sq. ft. At a sample 1.25 viewport aspect in the home preview, the same 45° FOV, zoom 1 and 1.13 padding produce camera distances of 8.932 and 8.974 m. The camera target's Z difference is 17.28 mm because it uses each footprint center. Both rooms have the same entrance-facing direction and two furniture sets. Room switching already refits position/zoom and remounts controls; framing excludes furniture, closet racks, door leaves and light meshes. The visible shift follows source-supported geometry, so no camera offset or floor-plan normalization was added. Compare 4136 with exact-family 3136/5136 when checking camera consistency manually.

### Approximate shared room templates — 2026-12-06

Following the decision to prefer consistent modeled layouts over small PDF-trace differences, the catalog generator now maps three compatible floor-2 patterns across floors 2–6 to shared approximate geometry: 2136 for two-closet `x134–x143/x145`, 2103 for compact `x103/x105/x107/x109/x111`, and 2104 for compact `x104/x106/x108/x110`. This covers 100 rooms and newly standardizes 75 previously distinct raw footprints, including 4135/4136. The generator checks wall/opening/closet structure and bounded source differences before applying each template; the original room trace, reported Facilities area and raw area comparison remain available. The planner's area check now reflects modeled geometry. All 208 default layouts still pass placement validation. First-floor exceptions, attached bathrooms, and other room shapes remain separate. See [the geometry consistency report](docs/PYON_CHEN_GEOMETRY_CONSISTENCY.md) for family counts and limits. Existing localStorage data is not rewritten; a previously saved layout outside the new footprint uses the existing checked-default fallback.

### Architecture cleanup — 2026-12-06

The existing 208-room catalog, 100-room approximate shared-template set (including 75 normalized raw footprints), reviewed traces, source PDFs, Facilities measurements and coverage ledger remain intact. This was a structural refactor: no wall, opening, fixture, furniture dimension, placement algorithm, camera fit, or saved-layout key/schema was deliberately changed. The unused `RoomFootprint.tsx` component, unused unit/area display helpers, and the historical `pyon-chen-double.ts` and `furniture-layouts.ts` paths were removed; their active data and logic moved to clearer modules. Archived 1207/1148 traces and the coverage/consistency scripts remain as source evidence and maintenance tools.

`RoomModel.tsx` now composes separate room architecture, fixture, bed/bunk, desk, and dresser modules in `src/components/room/`; camera fit and daylight moved out of `RoomViewer.tsx`. The route `src/app/rooms/page.tsx` mounts the editor, with controls and localStorage/editing state in `src/components/editor/`. The home selector uses a hall registry and room floor field. The same renderer and editor receive rooms from `src/data/rooms.ts`; building-specific Pyon-Chen source notes, furniture definitions, reference room, and layout templates are under `src/data/buildings/pyon-chen/`. Shared footprint/collision code is in `src/lib/furniture-placement.ts`. Furniture additions and saved layouts are scoped to the room's building ID; existing Pyon-Chen room IDs and `umd-room-layout:v1:<roomId>` keys remain stable.

The Python pipeline now keeps reviewed target-vector translation in `scripts/room_template.py` and PDF geometry conversion in `scripts/plan_geometry.py`. `room_pipeline.py` remains the Pyon-Chen adapter for its inventory, use screening, Facilities areas, and approximate shared-template mapping. A future hall can reuse the converter, template matcher, React room schema, and renderer, while supplying its own reviewed inventory, data module and catalog adapter. This has **not** yet been proven with a second hall. Remaining debt: source-overlay and occupancy reviews, the `x123A` bathroom area discrepancy, a second-hall integration proof, and manual visual interaction checks. The current 208 room definitions yield 536 checked illustrative layouts, and the generated catalog still uses the three shared templates in 100 rooms. TypeScript, the production build, Python consistency and coverage checks passed. Browser and visual checks were excluded by request. The old historical roadmap sections below record prior stages and may describe counts or paths that have since changed.

### Attached bathroom fixtures — 2026-12-06

The five modeled `x123A` bathrooms now render a white tank/bowl/seat toilet (15 × 30 inches), a 27 × 20 inch wall sink with faucet and mirror, and a shower with controls, head, tiled floor, drain and tiled back wall. The shower occupies a traced corner with a short perpendicular partition and an open side; it is not a freestanding enclosure. `bathroom-placement.ts` derives placement from each attached space's wall bounds and existing plan-symbol locations, then `BathroomFixtures.tsx` renders the reusable meshes. The catalog traces, room and bathroom boundaries, door geometry, furniture collision rules, and saved layouts were not changed. A lightweight check found all three fixture footprints and the partition inside each of the five bathroom bounds, without fixture overlaps or obstruction of a 24-inch connecting-door approach. TypeScript and the production build passed. Fixture dimensions and vertical details are illustrative; the original plan symbols do not establish exact equipment sizes, and the 101.04-versus-78-sq.-ft. bathroom area discrepancy remains unresolved. Browser and visual checks were excluded by request.

### Bed and bathroom visual refinement — 2026-12-06

The existing bed mesh now has a small pillow at the head and a subtle side seam on its six-inch illustrated mattress. The mattress sits slightly into its support so the pillow remains within the original bed height. The bathroom meshes have a flatter inset sink basin, a framed mirror, a fuller oval toilet bowl/seat, and a lightly inset shower floor with a low threshold. Placement, footprints, source dimensions, collision behavior, layout logic and saved state are unchanged. TypeScript and the production build passed. Visual review remains with the user; no browser or screenshot testing was performed.

### Dorm door finish — 2026-12-06

The shared door renderer now uses the existing oak veneer texture with a muted, neutral tint instead of a flat brown leaf. Darker edge faces and a simple metal lever and backplate on each side give the room and attached-bathroom doors depth without adding an asset. The existing leaf size, hinge offsets, swing angles, openings and room geometry remain unchanged. TypeScript and the production build passed; manual visual review is pending by request.

### Bathroom fixture polish — 2026-12-06

The shower drain no longer shares an exact surface with the inset shower floor: a shallow metal disc and three raised slots replace the coplanar circle that caused visible depth fighting in the supplied screenshot. The showerhead has a wall mount and narrow arm, and the control face now points into the alcove. The existing partition footprint has a restrained translucent glass finish and a thin metal edge at its open end. The sink has a defined oval rim and recessed-looking basin; the toilet tank and lid have softer proportions. A tiny repeated color pattern gives the bathroom floor a low-contrast tile finish without an external asset. Fixture locations, footprints, alcove dimensions, doors, room walls, bedroom layout, collisions and saved layouts are unchanged. TypeScript and the production build passed; browser and visual testing were excluded by request.

### Broader repeated-room normalization — 2026-12-06

The catalog no longer relies on room-number suffix lists to choose approximate shared footprints. A reusable structural matcher compares ordered walls, door/window roles and hinge direction, closet positions/fronts, and traced area with bounded measurement tolerance; the existing 2136/2103/2104 templates remain preferred representatives. It now groups 200 of 208 rooms into nine modeled families and changes 150 raw geometries, up from 100 rooms and 75 changed raw geometries. The 2136 family adds compatible `x226–x233/x235` rooms on floors 2–6: 4231 and 4232 now have identical modeled wall, opening and closet geometry despite small raw PDF differences. Compatible `x119/x121/x209/x211/x213` and `x144/x146` groups also gain shared templates. Raw traces, Facilities areas, room IDs, attached bathrooms, end-of-hall exceptions, collision code and saved-layout keys remain intact. Catalog continuity/opening checks, TypeScript and production build passed without PDF regeneration. See [the consistency report](docs/PYON_CHEN_GEOMETRY_CONSISTENCY.md) for family counts, remaining exceptions and the current entrance-aligned matching limit; visual review is pending.

### Attached bathroom floor and junction cleanup — 2026-12-06

The bathroom tile used a zero-thickness plane while the bedroom used a 20 mm slab, leaving an exposed underside and awkward wall/floor junctions from low camera angles. Both floors now share a finished top at y=0 and the same slab thickness. Bathroom walls, the glass partition/edge and fixture groups use that finished-floor reference. The shower tray and tiled back surface stop at the partition's inner face instead of intersecting its 3-inch thickness; the tile back starts at the tray surface, the low curb sits on top of it, and the drain disc sits directly on the finished shower surface. Fixture footprints, partition and wall positions, door openings, room measurements, furniture placement and saved state were not changed. TypeScript and production build passed; a lightweight geometry check found the tray and partition meet correctly in all five `x123A` bathrooms. Manual visual review is pending by request.

### Bathroom baseboard follow-up — 2026-12-06

The user's low-angle 4123 screenshot showed that the slab fix alone did not resolve the dark strips across the toilet and shower. The shared wall renderer kept its opaque 3-inch baseboard when the wall faded for the camera, and bathroom walls placed those strips against the fixtures. Bathroom walls now omit the dark baseboard; bedroom baseboards fade with their walls. The bathroom floor slab's exposed edge uses a light tile-compatible material instead of a heavily shaded dark side. The bathroom footprints, fixture positions, shower alcove, wall and door geometry, bedroom furniture and saved layouts remain unchanged. TypeScript and production build passed. Manual visual confirmation is still needed.

### Residential coverage discovery and central-row additions — 2026-12-06

Rooms 4112, 4114 and 4118 were absent because they had Facilities area records but no reviewed `room_inventory.json` entries or source traces. The former catalog writer silently skipped missing geometry, and the Facilities ledger grouped all unreviewed spaces as unresolved without listing bedroom-size candidates. The source PDFs have vector-drawn room labels, so searchable PDF text alone does not discover most labels. Native floor-2 vectors now establish corridor doors, exterior windows and one or two ordinary wardrobe recesses for `2112/2114/2118`; corresponding vectors match on floors 3–6. These 15 plan-screened candidates were added, three on each floor 2–6 and none on floor 1. The `x112` trace is 143.11 versus 147 Facilities sq. ft. (−2.64%); this discrepancy is retained rather than excluding a room whose plan features are supported.

The catalog now has **223 modeled bedroom candidates**, with **215 in shared geometry families**. A reusable coverage cross-check compares Facilities rooms, available plan text labels, reviewed inventory decisions and catalog membership, and the catalog writer fails on any reviewed likely bedroom lacking geometry. The coverage report lists every unreviewed bedroom-size Facilities record by floor, so the remaining 195 unresolved spaces are visible. No official bedroom assignments are supplied, and the vector-drawn labels still require architectural review; the new text-label extractor is useful for future searchable PDFs but is not a complete Pyon-Chen OCR solution. Floor 1, `x147` end rooms, central-wing and other unresolved spaces remain unmodeled until their use and native boundaries are checked. All 223 room definitions produce 576 checked illustrative layouts; the 15 new wall loops, doors, windows and closets, Python coverage and consistency checks, TypeScript and production build passed. No browser or visual testing was performed.

### Residential room-use audit and repeated-wing recovery — 2026-12-06

The catalog now contains **252 plan-screened bedroom candidates**, up from 223: **4 added on floor 1** (`1134/1136/1138/1140`) and **5 on each floor 2–6** (`x147/x206/x207/x208/x210`). Floor-2 native vectors establish individual corridor doors, exterior windows and ordinary wardrobe recesses for the upper-floor additions; corresponding floor-3–6 vectors match. `x207` is wider than adjacent `x209`, and `x210` retains its distinct wall returns, so neither was flattened into a neighboring template. Two native first-floor shapes capture the local columns and wall offsets; their checked repeats were not copied from the differently calibrated upper floors. The new traced areas differ from Facilities by −1.81% (`x147`) to +0.66% (`x210`), with no dimension fitted to reported area.

The missing-room bottleneck was the reviewed inventory/trace admission gate: Facilities records existed for `4207/4208/4210` and equivalent floors, but no review entry or geometry trace reached the catalog. PDF labels are vector outlines, so searchable text cannot supply complete room discovery. The reusable discovery helper now compares aligned source-plan vectors and applies building-specific architectural triage rules from `floor_plans/pyon-chen-discovery-rules.json`; the coverage ledger records a likely use and concrete review reason for every remaining record. Upper-floor thin-line vector sets match exactly, supporting repeated architectural assessments. Nine repeated `x203/x204` sink/appliance service spaces were newly excluded (2204 was already reviewed). **157 Facilities records remain unmodeled**, including 39 bedroom candidates needing distinct source traces, 77 small bathroom/support candidates needing fixture or parent-door review, and 41 common, support or genuinely unknown spaces. See [the coverage audit](docs/PYON_CHEN_COVERAGE.md) for floor-by-floor counts and each room's reason. All room-use assignments remain plan-screened, not official.

The four new first-floor rooms initially failed the illustrative furniture check because the existing rotated-room aisle validation subtracted its 2-inch boundary allowance along world z rather than the room-relative aisle length. The geometry was retained; the allowance now uses room-local coordinates, while furniture obstruction still checks the full aisle. Each new first-floor room has a valid one-set default and mirrored option. A checked two-set arrangement did not fit, so wardrobe count remains an occupancy clue rather than a forced furniture assignment.

### Shared wall cutouts and attached partitions — 2026-12-07

The renderer's floor-touching door outline doubled back on itself when a door filled its short wall segment, producing unreliable triangulation and stray entrance fragments. Full-width windows were similarly represented as holes touching the wall boundary. Door outlines now trace only the remaining wall, and full-width windows use separate solid sill and lintel surfaces. Attached `x123A` bathrooms also drew a second, uncut wall over the main room's bathroom doorway; the shared renderer now omits attached wall runs already represented by the main boundary, including short closet returns. This preserves the main room's solid partition and its actual door cutout without changing traced coordinates, furniture, or saved layouts.

A geometry-only check covered 262 generated room definitions and 3,474 wall segments: all wall loops joined, openings stayed within assigned walls, and triangulated wall area matched the expected solid area after door and window cuts. The five attached bathrooms each had two redundant shared wall runs identified. TypeScript and the production build passed. Camera-facing wall fading is separate from these solid geometry checks; manual visual inspection remains with the user.

The follow-up 4123 image exposed a separate solid-wall gap: the wider three-edge return between the bedroom and attached bathroom was left as thin surfaces, with an open band between the traced faces. The shared partition-fill rule now also turns that shallow return into one full-height solid block. The same geometry pattern occurs in all five `x123` rooms; its fill does not cross either door. This closes the dent without moving floor-plan edges or the bathroom doorway. Visual confirmation remains pending.

### Entrance frames, thresholds, and interior wall thickness — 2026-12-07

Door leaves already had hinge offsets inside their openings, but the cut wall left no visible support between the opening edge and the hinge. Each door now has a hinge-side jamb joining that edge to the pivot, and the leaf sits on the room side of the wall face. The primary entrance gets a floor-slab threshold only across its existing opening and outward wall thickness, closing the exposed floor strip without changing the traced floor polygon or door width. Attached-bathroom doors keep their adjoining bedroom and bathroom floors.

Interior partitions use one illustrative 5-inch visual thickness: closet returns, their solid fills, and main-room walls shared with attached spaces, including the `x123A` doorway walls. The existing exterior wall thickness remains 1.25 inches. Corner extensions use the neighboring visual thickness to meet it, while skipped duplicate attached walls no longer cause an exterior wall to extend past them. Room coordinates, source traces, furniture, collisions, and saved layouts are unchanged. The nominal interior thickness is a visualization choice, not a field measurement. Geometry-only checks covered the generated door openings and both entrance orientations; manual visual review remains pending.

The 4123 closet junction looked open because adaptive camera fading made its connecting interior wall transparent while the solid partition fills stayed opaque. Adaptive fading now applies only to exterior walls; interior walls and fills remain visually continuous. The explicit transparent-wall mode fades both interior walls and fills together. The existing closet entrance, bathroom door, footprint, and wall thicknesses are unchanged.

The later side view showed a second cause: the two full-height closet-side wall sections had no header across the open closet entrance. The shared fill rule now adds a 5-inch-thick wall header from 80 inches above the floor to the ceiling where that paired-return geometry occurs. It joins the wall tops while leaving the closet opening below accessible. The pattern appears in the five modeled `x123` rooms; a geometry check found no overlap with their doors. No traced wall or floor points changed. Manual visual confirmation remains pending.

### Closet rack direction and thick-wall junction correction — 2026-12-07

The closet header was removed. It crossed an intentional open closet entrance and did not address the actual wall-surface mismatch. The shared solid-fill geometry now extends each short partition to the visual thickness of its adjacent walls: 5 inches at the `x123` bathroom divider and the existing exterior depth where a closet meets an exterior wall. The fill keeps the traced room-facing edge fixed, so collinear faces line up without the earlier centered overhang. The long `x123` fill also reaches the neighboring exterior wall's outer face. No door, closet opening, floor polygon, or source trace changed.

First-floor closet racks were facing a solid partition because the rack's accessible-side test checked the room polygon but not walls between the wardrobe footprint and the candidate opening. Rack rendering now rejects any side blocked by a physical wall, then positions the rack's back against the opposite footprint edge. This changes 26 generated first-floor racks, including both in 1141, to the bedroom-facing side; other generated rack directions remain unchanged. Furniture clearance and default-layout selection retain their existing behavior: a focused comparison found no default or available-layout changes across 273 modeled rooms. Geometry checks confirmed 416 exterior-depth closet fills, five 5-inch bathroom-adjacent fills, flush outer faces in 3123/4123, and no mixed-thickness fill joins. TypeScript passed. Browser and visual checks remain with the user.

Room 1123's manually reviewed boundary had run down the bedroom side of its wardrobe footprint, leaving the rack in the gap against bathroom 1123A. The 1123 trace now follows two shallow closet returns around the existing wardrobe, using the same open-bedroom-side pattern as the upper-floor `x123` rooms. Its wardrobe center and accessible `x-` opening are inside the bedroom polygon; the bathroom boundary, fixtures, connecting door coordinates, and other room edges are unchanged. A targeted conversion gives 211.84 sq. ft. for the main room versus 211 reported (+0.40%); the attached bathroom remains 100.62 traced sq. ft. The 1123 default furniture layout still validates. No full catalog regeneration or visual check was run.

### Implementation update — 2026-11-16

**Current residential pipeline correction:** Geometry samples are no longer treated as bedroom evidence. Kitchen-like 1207 is excluded and uncertain open-passage 1148 is withheld from the residential catalog. The source index independently records room-use evidence/warnings; ordinary closets are allowed, while explicit service uses and specialized fixtures block admission. Twelve likely-bedroom candidates now span floors 1–6, including nine added in this batch. No room has an officially verified bedroom/occupancy assignment.

`room_pipeline.py` adds PDF/room lookup, checksum/scale checks, target-native template matching including openings, reviewed overrides for real opening differences, colored source overlays, a local review report and automatic catalog wiring. The UI selects a PDF and room, shows use evidence and an extracted footprint. Four new native selections were source-overlay reviewed; five reused candidates are vector-checked with overlay review pending. Final application checks were deferred at the user's request. See `docs/PYON_CHEN_BEDROOM_PIPELINE.md` for the corrected catalog, commands, area results and limits.

Repo audit and room data extraction are complete. Phase 1 now uses a reviewed **PDF vector trace** and independent graphic scale-bar calibration. Room 2136's outer envelope is about 11 ft 3.53 in × 19 ft 9.56 in; the floor includes two drawn partition notches. Its traced area is **221.81 sq. ft.**, compared with **221 sq. ft. supplied by the user and attributed to Facilities** (+0.81 / +0.37%). The inventory value has not been independently retrieved because room inventory requires login. Area is a cross-check and never adjusts calibration or dimensions.

The shared renderer now uses an ordered wall loop and polygon floor, with openings located along stable wall IDs. It supports simple concave outlines without room-specific JSX. The door gap/leaf and hinge interpretation were corrected using vectors; unknown storage partition heights are not extruded. The earlier raster measurements are superseded. Ceiling/opening heights remain placeholders; apparent storage and the furniture arrangement remain unverified for this room. The UI names the **2136 outline** without asserting double occupancy.

A small PyMuPDF development tool exports paths, converts manually reviewed traces to metric data, and compares selected translated boundary segments. Fifteen room outlines (floor prefixes 2–6 with suffixes 136, 138 and 142) have matching uninterrupted footprint segments in the drawings; this is not an occupancy map or proof of matching openings. Other similar shapes remain separate. First-floor printed area labels are recorded independently; no corresponding room-area labels were observed on floors 2–6. The additional ground-floor PDF is also noted.

**Phase 1 remains in progress:** no architectural measurement is field verified. Current priority is to finish deferred source-overlay/application checks, strengthen room-use/area provenance and make reviewed additions easier before furniture editing or bulk coverage. The original five-case geometry study is archived; the viewer now selects screened likely-bedroom candidates. Furniture editing, persistence and product catalogs remain unimplemented.

See `docs/PYON_CHEN_PLAN_NOTES.md` for evidence and remaining uncertainties, and `docs/FLOOR_PLAN_WORKFLOW.md` for the repeatable extraction and reported-area checks.

**Multi-room workflow study:** Added four reviewed path-selection traces alongside 2136. The converter joins native vector segments, splits intersections, trims dangling overruns, emits polygons/openings, and supports explicit allocation boundaries and outward doors. Those five outlines proved the geometry path, but they did not prove residential use; 1207 and 1148 are now withheld. Only 2136 retains optional illustrative furniture. First-floor comparisons: 1142 = 206.75 vs 207 sq. ft., 1207 = 249.52 vs 251, 1148 = 252.60 vs 252. Room 2103 = 148.00 with no reported area available. Calibration/coordinates were not fitted to areas. Heights and new-sample wall thicknesses are labeled placeholders. Path picking, room interpretation, openings/closures and overlay review remain manual; unattended conversion at hundreds-of-rooms scale is not proven. See `docs/PYON_CHEN_ROOM_STUDY.md`.

**Furniture source update:** Official Pyon-Chen webpage and furniture PDF reviewed. `src/data/furniture.ts` now stores building-specific definitions for the adjustable lifted bed, separate PDF single-bed configuration, bunk assembly, XL/twin mattresses, desk and dresser. Metric dimensions retain original inches, per-source observations/URLs, checked date and confidence. The desk is unresolved: webpage 42 × 24 × 53 in versus PDF 42 × 26 × 56 in. The example uses the PDF dimensions with the conflict visible. General mattress thicknesses remain unknown; the PDF's 6-inch callout is limited to its lifted-bed illustration. Room placements reference definition IDs and remain illustrative. Existing meshes use the sourced bed geometry, desk/hutch and 39-inch dresser height; internal construction is schematic. See `docs/PYON_CHEN_FURNITURE_SPECS.md`. This does not confirm furniture assignment/occupancy or complete Phase 1.

---

## 3. Scope and milestones

### MVP: one trustworthy, editable Pyon-Chen double

Required for MVP:

- [ ] One room geometry definition backed by sourced/verified measurements.
- [x] Room rendered from structured data, not geometry hardcoded throughout JSX.
- [ ] Correctly scaled beds, desks, dressers, door/window openings (where verified). Furniture dimensions are now sourced; desk conflict, room assignment and architectural verification remain open.
- [x] Select and drag movable furniture along the floor.
- [x] Rotate furniture in 90-degree steps.
- [x] Prevent placement outside walls / overlapping blocked footprints (simple 2D checks).
- [ ] Save and reload furniture arrangements locally.
- [x] Reset to default furniture arrangement.
- [x] Clearly show which dimensions are verified vs approximate.
- [ ] Basic usable desktop editor and inspect mode.

Not required for MVP:

- Full UMD building coverage, exact room lookup, user accounts, online sync, multiplayer, real-time collaboration, AI, photorealistic models, commerce integration, automated floor-plan parsing, sophisticated physics or architectural CAD.

### Roadmap by phase

| Phase | Outcome | Main deliverables | Exit criterion |
|---|---|---|---|
| **0. Repo audit** | Understand the existing prototype | File map, data flow, constraints, smallest change plan | Agent can explain current rendering path and identify hardcoded data |
| **1. Accurate room foundation** | One data-driven room | Measurements/provenance, consistent units, room schema, Pyon-Chen rendering | Room loads from data and matches verified reference dimensions |
| **2. Furniture editing** | Usable rearrangement | Selection, drag, rotation, boundary/overlap checks, reset | User can rearrange all movable MVP pieces without breaking camera interaction |
| **3. Persistence & polish** | Reusable layouts | Versioned local save/load, basic controls, labels, feedback | Reload keeps positions, reset restores defaults, malformed saves fail safely |
| **4. Room expansion** | More than one room | Room selector, room types, shared renderer, non-rectangular migration plan | Add a second room via data with minimal/no renderer changes |
| **5. Furniture catalog** | Try extra items | Generic item definitions, add/remove, dimension-aware sizing, product URLs | User can place a new item and see whether it fits |
| **6. Future enhancements** | Richer planning | Share links/cloud save, complex floor plans, higher fidelity models, AI suggestions | Introduced only in response to tested user demand |

Phases are **dependency order, not hard calendar promises**. It is fine to overlap small UX tasks, but prioritize reliable geometry before catalog breadth.

---

## 4. Architecture map (target, not necessarily current)

```mermaid
flowchart TD
    UI[Next.js UI: room picker / editor panels / controls]
    Catalog[Room and furniture definitions]
    State[Editor state: selected item + placements]
    Scene[React Three Fiber scene]
    Geometry[Room / furniture mesh builders]
    Validation[Placement validator: 2D footprints]
    Storage[Local layout store: localStorage]
    Future[(Optional cloud DB / catalog API)]

    UI --> State
    UI --> Catalog
    Catalog --> State
    State --> Validation
    State --> Scene
    Catalog --> Geometry
    Geometry --> Scene
    State <--> Storage
    Future -. later .-> Storage
    Future -. later .-> Catalog
```

### Architectural separation

- **Room definition:** Static architectural facts: walls, floor polygon, height, door/window openings, default fixtures, provenance.
- **Furniture/item definitions:** Dimensions, category, whether movable, and optional model/visual representation.
- **Layout/placements:** The items in a room, each with item ID, position, orientation, and optional variant. These are user-editable.
- **Scene renderer:** Purely converts room + placements into Three.js objects; should not own saved room data.
- **Editor/controller:** Selection, pointer/drag interactions, rotations, undo (optional), camera/edit-mode coordination.
- **Validation:** Pure geometric rules for fit and collision, independent from rendering.
- **Persistence:** Serializes/deserializes layouts without making the renderer responsible for storage.

### Suggested code organization (adapt to existing repo; do not restructure just to match)

```text
src/
  app/                       # Next.js routes / app shell (if app router)
  components/
    room/                     # Canvas, room geometry, furniture meshes
    editor/                   # Toolbar, item inspector, room selector
  data/
    rooms/                    # Pyon-Chen and other room definitions
    furniture/                # Furniture definitions and dimensions
  lib/
    geometry/                 # Bounds, footprints, rotations, overlap checks
    persistence/              # Local save/load/version migration
  types/                      # Room, Furniture, Placement, Layout types
```

These paths are **illustrative**. Respect existing conventions.

---

## 5. Data model and coordinate rules

### Invariants

1. **Use meters internally** for geometry, positions, and dimensions; convert to feet/inches only for display.
2. Choose and document a consistent world coordinate system, suggested: **X = room width, Z = room length, Y = height**, floor at `Y = 0`.
3. Room geometry describes immutable architecture. User layouts store item placements separately.
4. Every movable object must have a footprint and stable unique instance ID.
5. No room or product measurements should be presented as verified without source evidence.
6. Keep schema versioning simple, explicit, and backward-aware.

### Conceptual TypeScript types (adapt to repo)

```ts
type MeasurementStatus = "verified" | "estimated" | "reported" | "placeholder";

type SourceInfo = {
  description: string;         // e.g. source document / measured on-site
  url?: string;                // only if sharable/authorized
  checkedAt?: string;          // ISO date
  status: MeasurementStatus;
  notes?: string;
};

type Vec2 = { x: number; z: number };
type Vec3 = { x: number; y: number; z: number };

type Opening = {
  id: string;
  kind: "door" | "window";
  wallId: string;
  offsetFromWallStartM: number;
  widthM: number;
  bottomM: number;             // e.g. window sill; 0 for door
  heightM: number;
  source?: SourceInfo;
};

type RoomDefinition = {
  id: string;                  // e.g. pyon-chen-double-a
  buildingId: string;
  roomTypeLabel: string;
  floorBoundary: Vec2[];       // clockwise or counterclockwise polygon
  wallHeightM: number;
  openings: Opening[];
  defaultLayoutId: string;
  source: SourceInfo;
  // Optional verified exact-room mappings, added later
};

type FurnitureDefinition = {
  id: string;                  // e.g. umd-standard-desk
  label: string;
  dimensionsM: { width: number; depth: number; height: number };
  movable: boolean;
  source?: SourceInfo;
  modelUrl?: string;           // optional future GLB/GLTF
  externalProductUrl?: string; // optional future shopping link
};

type FurniturePlacement = {
  instanceId: string;          // unique even for two beds of same type
  furnitureId: string;
  position: Vec3;              // center/anchor convention must be documented
  rotationYDeg: 0 | 90 | 180 | 270;
};

type Layout = {
  schemaVersion: 1;
  id: string;
  roomId: string;
  name: string;
  placements: FurniturePlacement[];
  updatedAt: string;           // UTC ISO timestamp
};
```

**Pragmatic exception:** The existing renderer may begin with `{ widthM, lengthM }` for rectangles. That's acceptable for the first room if a future polygon boundary can be added without rewriting every subsystem. Avoid implementing generalized CAD-style topology prematurely. For non-rectangular rooms, a polygon footprint and wall segments will eventually be necessary.

### Data source and confidence policy

For each room, track:

- Where room dimensions came from (public residence-life drawing, authorized floor plan, on-site measurement, etc.).
- Which wall lengths, openings, furniture dimensions, and room-number mappings are **verified** vs **approximate**.
- Last verification date if available.
- Missing/uncertain measurements prominently; do not claim exact fit when geometry is estimated.
- Whether a floor plan can legally/appropriately be stored or published. **Do not include nonpublic access-controlled drawings or sensitive building details without permission.** Prefer derived dimensions you have permission to use.

### Suggested initial data-gathering checklist

- [ ] Confirm which Pyon-Chen double subtype is being modeled.
- [ ] Measure/verify interior width, length, and ceiling height.
- [ ] Verify door position, width, and approximate swing/clearance.
- [ ] Verify window position, sill height, and width.
- [ ] Verify dimensions and default positions of each included bed, desk, and dresser.
- [ ] Record source for every dimension and any known room variants.
- [ ] Explicitly flag unresolved values so the UI does not imply false precision.

---

## 6. Editor interaction workflow

### Modes

- **View mode:** Orbit/pan/zoom; no accidental furniture movement.
- **Edit mode:** Click an object to select; drag selected movable objects along floor plane; camera controls should not fight dragging.

### Selection → drag → validate → commit

```mermaid
flowchart TD
    A[Pointer selects movable item] --> B[Show selection outline / controls]
    B --> C[Drag item on floor plane]
    C --> D[Compute candidate position]
    D --> E{Within room and no blocked overlap?}
    E -- Yes --> F[Preview valid position]
    E -- No --> G[Keep last valid drag position]
    F --> H[Pointer release]
    G --> H
    H --> I[Commit last valid drag placement]
    I --> J[Update in-memory layout]
    J --> K[Save to localStorage / explicit Save]
```

### MVP behavior details

- Clicking empty space deselects the active item.
- Dragging uses an intersection with the **floor plane**; lock furniture vertical movement.
- Maintain item orientation during dragging.
- Rotation starts with **90° increments**; free rotation is not required.
- Validation occurs in the X/Z floor plane and uses rectangular oriented footprints. At 0/90/180/270°, basic width/depth swaps are enough for the rectangular MVP.
- Treat walls and immovable built-ins as constraints. Furniture can be movable or fixed according to definition.
- Door swing/required clearance may start as a warning zone rather than a physics-grade rule, but flag it clearly.
- Windows do not block floor footprints unless there is a relevant sill/fixture constraint.
- Reject invalid drags at the last valid position. A blocked rotation stays red and editable until it fits or the user reverts; never save an invalid state.
- Basic controls: **Select, Drag, Rotate, Reset, Save**. Add Delete/Add only when catalog/custom items exist.
- Avoid heavyweight transform gizmos and physics engines until simple pointer interaction proves insufficient.

### Placement validation — initial rules

1. Compute rotated item footprint centered at candidate X/Z.
2. Require the entire footprint to remain inside the floor boundary (rectangle for initial room).
3. Reject overlap with other blocking item footprints and designated architectural obstacles.
4. Allow a small geometry tolerance to avoid floating-point flicker.
5. Return a result such as `{ valid: boolean, reason?: string }` so UI feedback is independent of validation implementation.
6. Do **not** treat collision checks as proof of safe clearance; label exact-fit confidence based on underlying measurements.

**Later:** generalized polygon containment, irregular room cutouts, free-angle SAT/OBB collision detection, walkable clearance, outlet locations, furniture stacking/loft configurations.

---

## 7. Saving and room expansion

### Persistence MVP

- Use `localStorage` first; no auth or cloud database.
- Save a `Layout` keyed by `roomId` and schema version (or a stable layout ID).
- Sanitize/validate parsed saved data on load; fall back to defaults if malformed or incompatible.
- Include a **Reset to default** operation that does not mutate original room definitions.
- Clarify whether Save is explicit or autosave; begin with whichever is simpler and consistent. Provide clear UI feedback.
- Avoid putting unserializable Three.js objects in saved state.

### Adding more rooms

First add **a second room variant** as a proof that the data-driven design actually works. Then expand to common buildings/room types as accurate information becomes available.

**Room identification rules:**

- Distinguish verified room types from exact room-number mappings.
- Never claim every room in a building is identical because they share a hall name.
- If the floor/room number is unverified, select by generic **room type** and label it accordingly.
- If source access is limited, ship a small number of accurate room templates rather than a broad inaccurate catalog.

---

## 8. Furniture catalog (after the editable MVP)

### First version

- Small local catalog of useful items (mini fridge, storage shelf, chair, rug, couch, lamp).
- Accurate dimensions and clear units; generic shapes are sufficient initially.
- Search/filter categories and an **Add to room** action.
- On add, place near the center or an available location, then let the user move it. If there is no valid spot, communicate that.
- Allow removal of **user-added** items; optional restrictions for institution-provided items.

### Later product integrations

- Real products and external links (e.g., IKEA, Target) when a stable catalog source is available.
- Model/image URLs are optional; never sacrifice scale accuracy to use a prettier model.
- Affiliate links, live inventory, pricing scrapers, and commerce APIs are explicitly out of the initial scope.
- Respect brand licenses, model attribution, and terms for third-party assets.

---

## 9. User interface map

### MVP desktop layout

```text
+-----------------------------------------------------------------------+
| UMD Room Planner     [Pyon-Chen / Double]   [View/Edit]  [Save] [Reset]|
+------------------+------------------------------------+---------------+
| Room information | 3D ROOM CANVAS                     | Selected item |
| - room type      | orbit / pan / zoom                 | - name        |
| - dimensions     | drag and rotate in edit mode       | - dimensions  |
| - accuracy notes |                                    | - rotate      |
| - legend         |                                    | - fit warning |
+------------------+------------------------------------+---------------+
```

### UI principles

- The canvas should be the focus; keep controls obvious and sparse.
- Show a simple feet/inches dimension readout even if internal units are metric.
- Distinguish *verified* room sizes from estimates to build trust.
- Provide clear visual selected/invalid states, plus accessible text controls.
- Desktop editing first; mobile usability later, but do not make the page unusable on smaller screens.
- A 2D top-down toggle is useful after basic editing; it is optional for MVP unless geometry inspection is otherwise awkward.

---

## 10. Development workflow for a coding agent

### Working style (important)

Act like a **pragmatic senior developer**: smallest useful change, no speculative abstractions, no unnecessary dependencies, no overengineered testing, and no unrelated refactors.

For each implementation task:

1. **Inspect:** Read relevant files and locate current implementation before editing.
2. **Summarize briefly:** State existing behavior, the simplest change, and any critical open assumptions.
3. **Implement one vertical slice:** Change as few files as reasonably possible; keep UI functional.
4. **Verify proportionally:** Run relevant type/build checks and a few focused tests/manual checks; do not run long unrelated suites by default.
5. **Report:** List files changed, behavior added, remaining limitations, and next smallest step.
6. **Update this roadmap:** Mark accepted milestones done only after checking actual behavior; record meaningful design decisions.

### Agent guardrails

- Do not implement all phases in one pass.
- Do not substitute invented room dimensions with "realistic" guesses and label them accurate.
- Do not silently assume exact room numbers map to the same plan.
- Do not build auth, multiplayer, databases, APIs, AI, a product scraper, or an entire design system to deliver Phase 1–3.
- Do not rewrite the app solely to achieve the suggested directory tree or type signatures.
- Favor lightweight geometry utilities over physics engines.
- Keep room architecture immutable and editor layout mutable.
- Avoid massive generated 3D assets or heavy model downloads for the first release.
- Make uncertainties and blockers explicit; keep progressing on independent tasks when real measurements are pending.
- Ask for user input only when it truly blocks a correct decision (e.g., whether a supplied drawing may be used, incompatible choices in room geometry).

### Testing expectations (small, targeted)

- Geometry: check fit inside room, out-of-bounds rejection, 90° rotations, and overlap rejection.
- Persistence: save/reload round trip, reset, and invalid saved data fallback.
- Rendering: manually verify item dragging, camera controls, and door/window positions against room data.
- Build/typecheck: run project-standard commands when practical.
- Avoid full e2e infrastructure unless regressions justify it.

---

## 11. Recommended immediate work queue

### Task 0 — repo audit (first agent task)

**Status:** Complete; see `docs/PYON_CHEN_PLAN_NOTES.md`.

**Goal:** Understand what exists before implementation.

- Read `package.json` and relevant scene/rendering files.
- Identify current room definition, meshes, item transforms, camera controls, and unit conventions.
- Produce a compact file map of the actual repository.
- Note any difference between repo reality and this spec.
- Recommend the smallest first refactor.

**Done when:** The agent can point to the exact files required to make room geometry data-driven without changing unrelated code.

### Task 1 — room definition extraction

**Status:** Complete. Sources, metric units and a separate default layout retained. An ordered wall loop now defines a polygon floor; generated vector geometry replaces manually entered room dimensions.

**Goal:** Render the current Pyon-Chen prototype from a single source of data.

- Add a minimal typed room definition and furniture instance definition.
- Extract hardcoded width/length/height, openings, and starter furniture into data.
- Keep currently unknown measurements flagged `placeholder`.
- Ensure visuals are unchanged (except minor fixes) after extraction.

**Done when:** Editing room data changes the geometry; components no longer duplicate room measurements.

### Task 2 — verified measurement integration

**Status:** In progress. Reviewed PDF vectors, scale calibration and 446 supplied Facilities room-area records are integrated as cross-checks. Official building-specific furniture dimensions, variants and source conflicts are recorded and used by the example meshes. Real architectural measurements, the Facilities area basis, desk conflict, room furniture assignment and occupancy remain unresolved. Furniture editing is deferred for the current accuracy work.

**Goal:** Replace placeholders with documented, permitted dimensions.

- Obtain measurements from the user or approved sources.
- Store provenance and confidence.
- Update geometry and any derived furniture footprints.
- Clearly mark remaining unknowns in UI/notes.

**Done when:** A user can tell which measurements are verified and the room is visibly scaled accordingly.

**If measurements are unavailable:** Complete Task 1, leave data explicitly labeled placeholders, and move on to editor mechanics. Do not block all engineering work or invent measurements.

### Task 3 — select and drag

**Status:** Implemented in the existing editor; manual interaction review remains.

**Goal:** Move one movable furniture item reliably.

- Add click selection and floor-plane dragging.
- Prevent camera gestures from competing with dragging.
- Keep positions in React/editor state instead of directly mutating meshes only.
- Extend to other movable starter furniture.

**Done when:** All movable items can be selected and repositioned predictably.

### Task 4 — rotate and validate

**Status:** Implemented with valid-only dragging, 90-degree turns, red invalid rotation previews and a revert action; manual interaction review remains.

**Goal:** Prevent obviously impossible layouts.

- Rotate by 90°.
- Compute 2D footprints and room boundary checks.
- Flag item overlap with blocking objects and require a valid placement before saving or switching rooms.
- Display a clear invalid-placement signal.

**Done when:** Invalid drags stay at the last valid position; invalid rotations remain editable but cannot be saved, and revert restores the prior position.

### Task 5 — local persistence

**Status:** Implemented with explicit per-room localStorage saving, loading and reset; browser reload review remains.

**Goal:** Keep layouts between visits.

- Save/load versioned placement data.
- Implement reset to default.
- Add basic Save/Reset controls and errors/fallbacks.

**Done when:** A layout survives reload and reset restores the original arrangement.

### Task 6 — second-room proof

**Status:** Geometry sample proof complete. The catalog gates by independent plan-use review, with 16 likely-bedroom candidates and room-specific Facilities area checks. Five `x123` rooms include their connected, separately numbered bathrooms; small standalone or uncertain spaces remain outside the selector. 1207/1148 remain excluded or uncertain research cases. Equal reported areas only suggest reuse, and different areas stop template copying pending review. Five older reused source overlays and independent occupancy mapping remain open.

**Goal:** Verify the architecture is expandable.

- Add another verified room or a clearly labeled sample variant.
- Add a minimal room-type picker.
- Verify layout state is tied to the correct room ID.

**Done when:** Switching room definitions requires no room-specific scene rewrite.

### Task 7 — starter add/remove catalog

**Status:** Add/remove works with existing Pyon-Chen furniture definitions. A separate generic product catalog has not been added.

**Goal:** Move beyond provided furniture.

- Define a small set of generic products and dimensions.
- Add item insertion/removal and use the existing collision checks.
- Add catalog browsing only as needed.

**Done when:** A user can add a mini fridge/shelf, move/rotate it, save, and reload it.

---

## 12. Open questions and decisions to defer

| Question | Default decision for now |
|---|---|
| How accurate are UMD plans? | Use confidence/provenance; do not assert accuracy without evidence. |
| Should room IDs map to exact rooms? | Only after verification; otherwise use room templates. |
| Rectangle vs polygon room models? | Implemented an ordered interior-face wall loop and simple polygon floor, including concave notches. General CAD topology remains out of scope. |
| What units? | Meters internally; imperial display for users. |
| How should collision work? | 2D floor footprints and 90° rotation; no physics engine. |
| Should layouts sync between devices? | Not yet; localStorage first. |
| Should AI infer furniture placement? | No; add only after manual editing works well. |
| Should products have realistic 3D models? | Not required; correct dimensions first. |
| How to handle rooms/furniture with unknown dimensions? | Flag estimated/placeholder, limit exact-fit claims. |
| Can UMD floor plans be published? | Check source permissions and building/security sensitivities before storing/sharing. |

---

## 13. Final MVP acceptance scenario

A student visits the site and selects the **Pyon-Chen double**. They see a room with clearly indicated measurement confidence. They orbit around it, switch to Edit, select a desk, drag it to another valid position, rotate it 90°, and try (unsuccessfully) to push it through a wall or over another desk. They save their layout, reload the browser, and see the same arrangement. They can reset it to the default. No account or database is needed.

**This scenario is the quality bar for the initial release.** It matters more than number of supported buildings, shader quality, or feature count.

---

## 14. Suggested first prompt to hand to an agent

> Read `PROJECT_ROADMAP.md` and inspect the actual repository. First, map the relevant files and explain the current room rendering/data flow. Then implement **Task 1: room definition extraction**, with the smallest practical refactor. Keep existing visuals working. Do not invent measurements, add new infrastructure, or implement later roadmap phases. Run only relevant checks, summarize what changed, and identify the next step.

