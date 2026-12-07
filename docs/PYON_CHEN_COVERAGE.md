# Pyon-Chen Facilities coverage

This audit reconciles all 446 supplied Facilities records with plan-screened room-use decisions and generated catalog entries. Facilities `900 RESIDENTIAL` is an administrative code, not a bedroom assignment. Run `/tmp/umd-pdf-venv/bin/python scripts/coverage_report.py` to rebuild this report and `floor_plans/pyon-chen-coverage.json`.

## Coverage and this pass

| Floor | Modeled bedrooms | Added this pass | Attached | Excluded | Newly excluded | Remaining |
|---|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| 1 | 23 | 16 | 1 | 28 | 21 | 12 |
| 2 | 50 | 1 | 1 | 7 | 3 | 17 |
| 3 | 50 | 1 | 1 | 8 | 3 | 17 |
| 4 | 50 | 1 | 1 | 8 | 3 | 17 |
| 5 | 50 | 1 | 1 | 8 | 3 | 17 |
| 6 | 50 | 1 | 1 | 8 | 3 | 17 |
| **Total** | **273** | **21** | **6** | **67** | **36** | **100** |

The catalog retains all 252 previously modeled rooms and adds 21 plan-screened bedrooms. 260 source overlays still await manual review. No official occupancy assignment was supplied.

The 36 new exclusions comprise 15 repeated `x125/x148/x215` study or common rooms, `1108` (non-bedroom, exact support use pending), and 20 previously unresolved first-floor 1200-wing spaces (confirmed non-bedroom wing, exact individual uses pending). Existing exclusions remain in place.

## How discovery reaches the catalog

1. Facilities contributes exact room IDs and areas for reconciliation, but its common RES code does not assign bedroom use.
2. Searchable PDF labels are collected where available. Pyon-Chen labels are mostly vector outlines; source-plan walls, doors, windows, closets and specialized fixtures therefore need an architectural review tied to the room number. Aligned floor-plan vectors are compared for repeated patterns.
3. A reviewed `room_inventory.json` entry records likely bedroom, attached, excluded or uncertain use, plus source evidence. Building-specific triage rules assign a likely purpose and missing-review reason to each still-unreviewed Facilities row without admitting it as a bedroom.
4. A likely bedroom receives a native or target-vector-checked trace. The converter builds walls, openings and fixtures; the catalog includes only eligible reviewed entries with generated geometry. Coverage validation compares inventory, catalog, Facilities and any searchable labels so gaps remain visible.

## Why bedrooms were missing

1. **Room labels are vector outlines.** The text extractor sees almost none of the numbered plan spaces. Facilities supplied all 446 IDs, but no map from each ID to an enclosed drawing region. This is the largest discovery bottleneck.
2. **A reviewed native trace is required for catalog admission.** First-floor rooms and `x217` remained visible in the coverage ledger but absent from the selector because no trace had passed geometry review. The current template copier verifies translation only; first-floor calibration, end returns and attached-space topology often need a separate trace.
3. **Facilities use codes are too broad.** `900 RESIDENTIAL` did not distinguish bedrooms from study/common, bathroom or support spaces. The `x125/x148/x215` false bedroom candidates required architectural interpretation; the user has now classified those as study/common.
4. **Catalog filtering was a consequence, not the first failure.** The catalog intentionally admits only reviewed likely bedrooms with generated geometry. Its coverage check exposes pending candidates, but does not discover or trace them automatically.

For a future hall, add a source-plan space map that links vector or OCR room numbers to enclosed regions and records corridor doors, exterior windows, closet recesses and plumbing/service symbols. Rank repeated shapes using rotations, reflections and small PDF-coordinate tolerances, then require native opening checks before reuse. Keep use decisions in building-specific review data and make strong unmodeled bedroom candidates a visible generation gate. This is a recommendation; this pass did not redesign discovery.

The floor-2 through floor-6 thin-line vector sets are identical at 0.01 PDF-point precision: 3: 100%, 4: 100%, 5: 100%, 6: 100%. Matching vectors support repeated floor patterns; room labels and official use still require interpretation.

## Remaining likely uses

| Floor | Bedroom candidates | Bathroom/support | Other support | Common/suite | Unknown |
|---|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 | 3 |
| 1 | 2 | 7 | 0 | 0 | 3 |
| 2 | 0 | 14 | 0 | 2 | 1 |
| 3 | 0 | 14 | 0 | 2 | 1 |
| 4 | 0 | 14 | 0 | 2 | 1 |
| 5 | 0 | 14 | 0 | 2 | 1 |
| 6 | 0 | 14 | 0 | 2 | 1 |
| **Total** | **2** | **77** | **0** | **10** | **11** |

These are architectural triage assessments, not official room-use classifications. A bedroom candidate stays out of the selector until its native walls, openings and closet geometry are reviewed. Small-room categories do not assign an attached parent without a drawn connecting door.

## Room-by-room remaining assessment

Every remaining Facilities record appears below. Records sharing the same architectural review reason are grouped; the generated JSON ledger also stores the assessment and reason on each individual record.

### Floor 0

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 0103 (181), 0104 (200) | unknown | low | Bedroom-sized space without a reviewed corridor door, exterior window and closet trace; inspect those plan features and any specialized fixtures. |
| 0202 (340) | unknown | low | Large or irregular space without a reviewed bedroom-style entrance, window and closet; inspect the plan use label, fixtures and internal partitions. |

### Floor 1

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 1101 (305), 1115 (258) | unknown | low | Larger first-floor corner or unusual room; the ordinary bedroom door-window-closet pattern has not been established. Review its native walls, fixtures and use label. |
| 1121 (221), 1123 (211) | bedroom-candidate | high | The first-floor wall topology beside 1123A differs from the upper-floor template; native boundary and door connectivity still need review before a valid model can be admitted. |
| 1126 (81), 1127 (80), 1129 (76), 1130 (69), 1131 (68), 1132 (69), 1133 (69) | bathroom-or-support | medium | Small partitioned cluster beside the residential wing, corresponding to plumbing and support clusters on the repeated upper plans. Exact restroom use and parent-door connection need review. |
| 1148 (252) | unknown | medium | Reviewed open allocation boundary, extensive glazing and unusual exterior egress. Existing study trace is withheld until room use and corridor separation are resolved. |

### Floor 2

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 2126 (81), 2127 (80), 2129 (76), 2130 (67), 2131 (66), 2132 (71), 2133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 2201 (478), 2202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 2218 (81), 2219 (80), 2221 (80), 2222 (75), 2223 (69), 2224 (67), 2225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 2240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 3

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 3126 (81), 3127 (80), 3129 (76), 3130 (67), 3131 (66), 3132 (71), 3133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 3201 (478), 3202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 3218 (81), 3219 (80), 3221 (80), 3222 (75), 3223 (69), 3224 (67), 3225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 3240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 4

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 4126 (81), 4127 (80), 4129 (76), 4130 (67), 4131 (66), 4132 (71), 4133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 4201 (478), 4202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 4218 (81), 4219 (80), 4221 (80), 4222 (75), 4223 (69), 4224 (67), 4225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 4240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 5

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 5126 (81), 5127 (80), 5129 (76), 5130 (67), 5131 (66), 5132 (71), 5133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 5201 (478), 5202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 5218 (81), 5219 (80), 5221 (80), 5222 (75), 5223 (69), 5224 (67), 5225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 5240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 6

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 6126 (81), 6127 (80), 6129 (76), 6130 (67), 6131 (66), 6132 (71), 6133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 6201 (478), 6202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 6218 (81), 6219 (80), 6221 (80), 6222 (75), 6223 (69), 6224 (67), 6225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 6240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

## Source and modeling limits

The five `x147` end bedrooms use a floor-2 native vector selection with exact matching wall and opening paths on floors 3–6. Their traced 216.99 sq. ft. is 1.81% below Facilities 221 sq. ft.; the recorded discrepancy was not fitted away.
The `x206/x207/x208/x210` additions have native corridor doors, exterior windows and two apparent wardrobes. `x207` traces 248.10 versus 247 Facilities sq. ft. and is wider than `x209`; `x208` traces 221.81 versus 221; `x210` traces 222.47 versus 221, with two small source drafting gaps explicitly bridged. All corresponding floor vectors were checked.
The `x203` service spaces show a sink/storage arrangement, while `x204` has an appliance bank. Their aligned plan vectors repeat on floors 2–6; they are excluded from the bedroom selector, though exact official use is unverified.
This pass modeled 16 first-floor bedrooms and the five `x217` bedrooms. The x217 room-crop vectors are identical on floors 2–6 (353 straight segments per floor), so its stepped footprint and window openings repeat. Its lower interior finish is inferred from the drawn outer wall and thickness. First-floor rooms retain their own geometry; 1114 traces 214.73 versus 207 Facilities sq. ft. and warrants source review.
User review classifies `x125`, `x148` and `x215` as study/common rooms, `1108` as non-bedroom support, and the first-floor 1200 wing as non-bedroom with exact individual uses pending. `1121` and `1123` are confirmed bedrooms but need a reviewed boundary around the 1123A bathroom connection before modeling; none was substituted from an upper floor.
A complete bed/desk/dresser template did not fit every new compact or windowed room. A checked bed-only starting arrangement now appears where it passes the existing floor, opening, aisle and collision rules; other furniture can be placed manually.
Of the 6 reviewed attached spaces, 5 are included in modeled parents. 1123A remains linked to unmodeled 1123. The `x123A` bathroom traced-versus-Facilities area discrepancy also remains open.
No website, browser, screenshot or visual application testing was performed; source overlays and room use still need manual confirmation.
