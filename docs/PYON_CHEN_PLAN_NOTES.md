# Pyon-Chen plan audit and Phase 1 measurements

Reviewed 2026-11-16. **The earlier raster-derived measurements below are superseded by a reviewed vector trace.** More precise PDF coordinates improve reproducibility; they do not establish survey accuracy.

## Current implementation

- `src/data/room.ts`: metric room, ordered wall loop, openings, fixture footprints and provenance types.
- `src/data/generated/pyon-chen-2136.ts`: generated geometry; edit its source trace instead.
- `floor_plans/traces/pyon-chen-2136.json`: selected PDF coordinates, calibration, source checksum, inferred fixtures and reported area.
- `src/data/pyon-chen-double.ts`: sources, placeholder heights and illustrative furniture arrangement; the filename is historical, **not a confirmed occupancy classification**.
- `src/data/room-geometry.ts`: bounds and polygon area derived from the wall loop.
- `src/components/RoomModel.tsx`: polygon floor and wall segments with openings; no four-wall assumption. Unknown storage partition heights are not extruded.
- `src/components/RoomViewer.tsx`: canvas, lighting, orbit/pan/zoom and camera framing from bounds.
- `src/data/rooms.ts`: consumes the automatically generated, room-use-screened catalog; layouts are empty where furnishings are unknown.
- `src/app/page.tsx`: room selector, estimates, unknowns, optional illustrative items and reported-area comparison.
- `scripts/plan_geometry.py`: thin PyMuPDF inspection/conversion utility, not an automatic room recognizer.

The selector now offers 12 screened likely-bedroom candidates, with room-use evidence kept separate from geometry matches. Kitchen-like 1207 and uncertain 1148 are excluded from that catalog. See [the multi-room study](PYON_CHEN_ROOM_STUDY.md) for the four added path-selection traces, area comparisons and remaining manual work. Furniture editing, persistence and catalogs remain unimplemented.

## Documents and area labels

There are now **seven** one-page PDFs: the requested floors 1–6, plus an added ground-floor sheet.

| File | Drawing / plot date | Observations |
| --- | --- | --- |
| `pyonchen0.pdf` | 434_0 / July 14, 2021 | Ground floor, predominantly service spaces. No room-area labels observed. |
| `pyonchen1.pdf` | 434_1 / March 6, 2023 | More varied spaces and room outlines. Contains room number, use and square-foot labels, drawn as vector outlines. Graphic 0–30 ft bar spans 119.94 displayed PDF points. |
| `pyonchen2.pdf` | 434_2 / July 14, 2021 | Residential floor; reference room 2136. Graphic 0–30 ft bar spans 127.02 points. |
| `pyonchen3.pdf`–`pyonchen6.pdf` | 434_3–434_6 / July 14, 2021 | Similar floor arrangement to floor 2. Selected repeated boundary segments and scale-bar positions agree. |

Floors 2–6 have room-number labels but **no room-area labels observed**. Text extraction does not find the first-floor area labels because those characters are drawn paths. No hidden room-area table or semantic room polygons were found by inspecting page text, vector paths and resources; this is not proof that every possible PDF metadata field was exhaustively decoded.

Manually transcribed first-floor examples are stored in `floor_plans/traces/pyon-chen-area-labels.csv`: 1134/1136/1138/1140 = 220 sq. ft.; 1135/1137/1139 = 219; 1141 = 220; 1142 = 207; 1143 = 218. These are **reported drawing labels**, not field measurements. Do not transfer 1136's label to 2136 or infer identical footprints from equal rounded areas.

## Vector calibration and room 2136

PyMuPDF exposes the line, rectangle and curve coordinates directly. Apply `page.rotation_matrix` to obtain **displayed PDF points**, origin at top left, x right and y down. The page has `/Rotate 90`; using raw coordinates without this transform would swap the axes.

Graphic scale-bar endpoints:

- 0 ft: `(394.02, 365.22)`.
- 30 ft: `(521.04, 365.22)`; span **127.02 points**.
- Check intermediate x positions: 10 ft = 436.38; 20 ft = 478.68. The small spacing differences reflect drawing quantization.
- Conversion: `metersPerPoint = 30 * 0.3048 / 127.02 = 0.0719886632`.

The nominal 1 inch = 17 ft title-block scale independently implies about 127.06 points for 30 ft, close to the graphic bar. Use the measured bar consistently; never calibrate using reported room area.

Selected **finished interior face lines**, not wall centerlines or their stroke extents:

- Exterior face x = 994.44; corridor face x = 1078.26: depth **83.82 points**.
- Side faces y = 345.06 and 392.88: width **47.82 points**.
- Origin `(1036.35, 368.97)` centers the outer envelope. Model x = displayed y minus origin y; model z = displayed x minus origin x. Model -z faces the exterior, not compass north.
- Two drawn partition fingers occupy x = 1063.80–1065.54, extending 9.18 points from each side wall. The traced floor closes around these strips, giving a concave 12-edge boundary. Their heights are unknown, so the renderer leaves them unextruded.

The selected coordinates and observed path indices are stored in the trace. Indices are diagnostic only; the PDF checksum detects source replacement. The preview command overlays the traced perimeter on the actual drawing for review.

| Feature | Earlier image estimate | Reviewed vector result | Confidence / limitation |
| --- | --- | --- | --- |
| Outer width × depth | 11 ft 3 in × 19 ft 9 in | **11 ft 3.53 in × 19 ft 9.56 in** (3.442498 × 6.034090 m) | Scale-based estimate; UI rounds to half inches. PDF precision is not physical accuracy. |
| Window opening | 35 in | **35.88 in** between wall returns | Drawn opening span; inner symbol span is **31.97 in**, not necessarily verified glass or clear opening. |
| Door opening | 35 in | **39.96 in** wall gap; **36.05 in** drawn leaf | Distinguishes wall opening from door leaf. |
| Door position / hinge | About +2 in; hinge at model positive x | Opening center **+2.04 in**; hinge at **model negative x**, swung inward | Earlier hinge interpretation was reversed. Leaf and frame drawing positions remain approximate. |
| Storage footprints | 26 × 36 in each | **26.02 × 36.05 in** each, outside the partition strips | Storage/wardrobe function is inferred; fixtures remain amber floor markers. |
| Wall face separation | Uniform 3 in placeholder | Exterior about **10.37 in**, side/corridor **8.50 in**, partition strips **4.93 in** | Scale estimates of selected face separations, not verified wall assembly details. |
| Ceiling / opening heights | Prototype values | Retained 8 ft ceiling, 80 in door, 34 in sill and 48 in window | Unknown; explicit visualization placeholders. |
| Furniture | Prototype dimensions and layout | Published UMD specifications now drive selected example meshes; see [furniture source audit](PYON_CHEN_FURNITURE_SPECS.md) | Desk sources conflict; no room-specific furniture assignment or arrangement is verified for 2136. |

No architectural dimension is marked `verified`. The confirmed document observations are the room labels, drawn lines/swing symbols, scale-bar labels and first-floor printed area labels. Their physical interpretation still needs confirmation.

## Reported area cross-check

The user reports that **UMD Facilities lists 2136 at 221 sq. ft.** The public [building inventory](https://facilities.umd.edu/info-resources/building-inventory?page=13) requires login for room inventory. This value is preserved as **user-provided, attributed to Facilities, not independently retrieved**. An authorized inventory export would strengthen that provenance. Its area accounting and rounding rules remain unknown.

| Basis | Area | Difference from reported 221 |
| --- | --- | --- |
| Previous rounded raster rectangle, 135 × 237 in | 222.1875 sq. ft. | +1.1875 / +0.54% |
| Vector outer envelope | 223.5916 sq. ft. | +2.5916 / +1.17% |
| **Traced floor excluding the two drawn partition strips** | **221.8096 sq. ft.** | **+0.8096 / +0.37%** |

The floor area includes the apparent storage areas; it subtracts only the traced partition material. Nothing was resized to fit 221. The residual may involve boundary interpretation, drawing rounding, undocumented projections or inventory conventions. Similar area alone cannot verify wall lengths, shape, windows, occupancy or usable furniture space. Do not automatically subtract inferred storage footprints or treat small percentage differences as an accuracy guarantee.

The converter emits envelope/traced areas and optional signed differences. The UI recomputes the traced polygon area from the same walls it renders. Reported values remain separate from geometry and calibration.

## Room footprint families

The building has deeper side-wing rooms, shorter central-wing rooms, mirrored variants, end rooms and irregular/shared spaces. A building-wide room-type or occupancy map is **not** established.

### Drawing-equivalent reference family

At 0.01 PDF point comparison precision, the ten uninterrupted face segments of the reference footprint match after translation in each of these rooms:

| Floor | Room labels | Translation relative to reference, displayed PDF points |
| --- | --- | --- |
| 2 | 2136, 2138, 2142 | (0, 0), (0, 50.82), (0, 152.40) |
| 3 | 3136, 3138, 3142 | Same three translations |
| 4 | 4136, 4138, 4142 | Same three translations |
| 5 | 5136, 5138, 5142 | Same three translations |
| 6 | 6136, 6138, 6142 | Same three translations |

All 12 boundary vertices are present as drawn endpoints; the two interrupted door/window faces are closed across their openings. `pyon-chen-footprint-group.json` records the reviewed candidates, and the `compare` command reproduces the solid-segment checks. This is **footprint evidence only**: openings, fixture interpretation, date, room label and occupancy require their own review. These are not automatically published room-to-template assignments.

### Similar outlines kept separate

- **2134**: width 47.34 points versus the reference's 47.82, about 1.36 inches narrower; depth 83.82 points. Do not merge just because it looks similar.
- **2140**: width 47.76 points, about 0.17 inches narrower. This could be drawing quantization, but it is not an exact coordinate match.
- **2137 and 2139**, across the corridor: side-face spans are respectively 47.46 and 47.10 points, versus 47.82. They also have mirrored entry/storage arrangements. Do not apply a simple mirror of 2136 without tracing them.
- **2103**, a central-wing example: outer envelope about 43.56 × 61.26 points (roughly 10.29 × 14.47 ft). This is a clearly different footprint family; no occupancy is assigned.
- **2148/end-room outlines** and first-floor large/shared spaces have jogs or other differences. Separate traces are required. The new study integrates first-floor 1148 as an end/corner case; no floor-2 2148 mapping is inferred.
- First-floor rooms have their own calibration, a newer drawing date and local projections; do not treat the floor-2 equivalence list as applicable to floor 1.

The official [Residential Facilities page](https://drf.umd.edu/facilities/residence-halls-communities/pyon-chen-hall) describes singles and doubles at building level and warns that room dimensions are approximate. It does not establish the occupancy of 2136. Its furniture dimensions and linked PDF have now been integrated into the shared definitions; see [the furniture source audit](PYON_CHEN_FURNITURE_SPECS.md). Published dimensions do not establish room-specific furniture assignment or arrangement.

## Data and workflow decisions

Walls form one ordered, closed loop of **interior-face segments**. Their start points define the floor polygon; bounds and area are derived, not duplicated as hardcoded sizes. Stable wall IDs locate openings by distance along a segment. This supports rectangles, jogs and concave simple polygons using the same renderer. No CAD topology, disconnected floor islands, interior holes, curved walls or automatic room recognition is implemented.

See [the repeatable extraction workflow](FLOOR_PLAN_WORKFLOW.md) for inspection, tracing, regeneration, comparison and area cross-check commands. No new application dependency is required; PyMuPDF is only a development tool. Source PDFs remain local inputs rather than public assets.

## Still needed

1. An authorized Facilities inventory export/source for 2136's reported area and its measurement basis.
2. Confirm occupancy/subtype and any exact-room template assignment independently of geometry.
3. Verify selected wall faces, clear dimensions, ceiling/opening heights and sill height on site or from dimensioned drawings.
4. Confirm storage function, partition height and usable dimensions; check any omitted projections.
5. Verify room-specific furniture, heights and arrangement.
6. Improve source-path selection and expand independent checks before attempting bulk coverage; five distinct sample outlines and the selector are now implemented.

Phase 1 remains **in progress**. Vector precision and a close reported-area check improve confidence in the extraction process without establishing verified physical dimensions.

Current room-use corrections, nine additional candidates and pending reviews are documented in [the bedroom pipeline](PYON_CHEN_BEDROOM_PIPELINE.md). The five-case geometry study is not evidence that all five spaces are bedrooms.
