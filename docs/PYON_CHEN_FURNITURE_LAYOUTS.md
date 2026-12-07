# Illustrative furniture layouts

This document records the 16-room November 17 layout stage. The current catalog contains 271 rooms; the layout generator and validation rules are in `src/data/buildings/pyon-chen/layouts.ts` and `src/lib/furniture-placement.ts`.

Current defaults use the existing templates when they fit and a bounded placement search otherwise. All 271 rooms receive a checked complete set: one bed, desk and dresser, or two of each where two apparent closets suggest two sets. Exact occupancy is unverified. Saved custom layouts retain their room keys and continue to load even when an older starting-layout option has been replaced.

Updated 2026-11-17. All **16 likely-bedroom candidates** now load with one bed, desk and dresser in the main room, using the existing official UMD furniture definitions. Attached bathrooms contain only schematic fixtures. This is a planning example, not an occupancy classification or an official supplied-furniture list. The kitchen-like and uncertain spaces remain excluded from the catalog.

## Available arrangements

| Rooms | Default | Additional checked options |
| --- | --- | --- |
| 2136, 2119, 2138, 4136, 6142 | One set | Mirrored one set; two sets |
| 2103, 1109, 1111, 3103, 5103 | One set | Mirrored one set |
| 1142 | One set | Mirrored one set |
| 2123, 3123, 4123, 5123, 6123 | One set, corner arrangement | No other current template passed |

A set is an 85 × 39-inch adjustable bed, the PDF's 42 × 26-inch desk/hutch, and a 30 × 24-inch dresser. Metric dimensions come from the shared definitions. The desk's conflicting webpage dimensions remain visible. The raised bed setting remains illustrative; bunk/configuration assignments are unverified.

Furniture is visible initially. PDF and room selection still work, and an **Example layout** selector offers only arrangements that passed the checks. The furniture checkbox can hide it for geometry comparison. The plan preview shows the selected furniture footprints as well as doors/windows; the same placements feed the 3D scene. Switching examples changes the displayed arrangement without modifying architectural geometry or saving user state.

## Small reusable implementation

`src/data/buildings/pyon-chen/layouts.ts` contains three wall-relative templates:

- **Single side:** bed on one side, desk and dresser on the other.
- **Single corner:** bed on the opposite side, with the dresser near the window corner and desk behind it. This leaves 2123's narrow entry hall clear.
- **Two window desks:** desks flank the window, two beds follow the side walls, and dressers sit behind them, leaving the entry/storage end clear.

The primary entry establishes a local width/depth frame. Templates use actual furniture dimensions and room bounds, try a short list of front offsets for column/step recesses, and can mirror the arrangement. Bed head and desk hutch orientation are preserved when mirroring. The first valid instance is used; this is a bounded template fit, not an optimizing planner.

Identical room shapes reuse identical default placements. In particular, 2136/2138/4136/6142 share the reference arrangement; compact 2103/3103/5103 share theirs. Rotation of the room's source axes is handled by the entry-relative frame. New shapes get the same checked templates and a visible fallback note if none fits.

`src/data/buildings/pyon-chen/rooms.ts` attaches the resulting layout data to each room. `layoutsByRoom` holds the options; the default is always the one-set example in the current catalog. Placements retain stable instance IDs, definition IDs, floor positions and rotations. They are separate from generated wall/opening geometry and can later be copied into editable state. The old hardcoded six-item arrangement was removed from the architectural reference file.

## Fit and access checks

Each offered arrangement is checked against:

- Polygon containment, including narrow concave notches; a small floor-edge allowance and at least 2 inches between solid furniture footprints.
- Every door's conservative swing/approach rectangle, including the separate bathroom door in 2123.
- Window spans with an 18-inch inside strip, preventing the current tall pieces from covering those spans.
- Existing inferred fixture footprints and ordinary entry-side closet pockets inferred from short partition fingers. Reserve 24 inches in front of those pockets. The side-hall wardrobe in 2123 uses its two existing traced pocket edges as a local exception.
- A 30-inch straight main aisle within the floor, 30-inch desk-front access, and 24-inch drawer-front access. These free access zones can share circulation space but cannot overlap solid furniture or inferred storage bodies.

These are planning heuristics using approximate room data. Closet function/heights, architectural projections, furniture stock, drawer details and usable clearances remain unverified. Circulation checks cover a straight main aisle and local access rectangles; turning paths and real-world obstructions still need review.

## Difficult shapes and limitations

- **2123:** the L shape and wardrobe/bathroom recess leave a narrow entry hall. The one-set corner arrangement passes. A mirrored or two-set template does not pass the current clearances.
- **1142:** exterior/column recesses shorten useful furniture runs. Its one-set variants pass; two sets do not.
- **Compact rooms (2103/3103/5103 and 1109/1111):** there is insufficient room for the current two-set template while preserving its window, desk and storage allowances. This does not establish that these are official single rooms or rule out a real bunked configuration.
- **Larger two-set examples:** fit depends on the measured outline, selected desk variant and inferred storage position. Treat near-capacity clearances cautiously until independently measured.

No chairs or additional decor were invented. Desk-front space is reserved for chair use. Detailed bunk layouts require room-specific evidence and more component geometry.

## Verification

TypeScript/build checks and focused data checks covered all 12 complete defaults and every offered variant. Checks also rejected deliberate overlap/outside placements and confirmed placement reuse across repeated shapes. Five rooms offer two-set layouts; eleven offer a mirrored one-set option. The source-overlay reviews already marked pending remain pending. Browser visual verification was not performed, respecting the earlier request to skip it.
