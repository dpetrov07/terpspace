# Pyon-Chen Facilities coverage

This audit reconciles all 446 supplied Facilities records with plan-screened room-use decisions and generated catalog entries. Facilities `900 RESIDENTIAL` is an administrative code, not a bedroom assignment. Run `/tmp/umd-pdf-venv/bin/python scripts/coverage_report.py` to rebuild this report and `floor_plans/pyon-chen-coverage.json`.

## Coverage and this pass

| Floor | Modeled bedrooms | Added this pass | Attached | Excluded | Newly excluded | Remaining |
|---|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| 1 | 7 | 4 | 1 | 7 | 0 | 49 |
| 2 | 49 | 5 | 1 | 4 | 1 | 21 |
| 3 | 49 | 5 | 1 | 5 | 2 | 21 |
| 4 | 49 | 5 | 1 | 5 | 2 | 21 |
| 5 | 49 | 5 | 1 | 5 | 2 | 21 |
| 6 | 49 | 5 | 1 | 5 | 2 | 21 |
| **Total** | **252** | **29** | **6** | **31** | **9** | **157** |

The catalog retains all 223 previously modeled rooms and adds 29 plan-screened candidates. 239 source overlays still await manual review. No official bedroom-use or occupancy assignment was supplied.

## How discovery reaches the catalog

1. Facilities contributes exact room IDs and areas for reconciliation, but its common RES code does not assign bedroom use.
2. Searchable PDF labels are collected where available. Pyon-Chen labels are mostly vector outlines; source-plan walls, doors, windows, closets and specialized fixtures therefore need an architectural review tied to the room number. Aligned floor-plan vectors are compared for repeated patterns.
3. A reviewed `room_inventory.json` entry records likely bedroom, attached, excluded or uncertain use, plus source evidence. Building-specific triage rules assign a likely purpose and missing-review reason to each still-unreviewed Facilities row without admitting it as a bedroom.
4. A likely bedroom receives a native or target-vector-checked trace. The converter builds walls, openings and fixtures; the catalog includes only eligible reviewed entries with generated geometry. Coverage validation compares inventory, catalog, Facilities and any searchable labels so gaps remain visible.

## Why bedrooms were missing

1. **Reviewed inventory was the admission gate.** Facilities rows without `room_inventory.json` entries and reviewed traces never reached catalog generation. This was the immediate cause for `4207`, `4208`, `4210`, their equivalent rooms, and `x147`. The catalog now fails if a reviewed likely bedroom lacks geometry; the coverage report flags unreviewed candidates.
2. **Plan labels are vector outlines.** Searchable PDF text does not recover most room numbers, so the generic text-label pass cannot discover all spaces. The repeatable audit now also compares native thin-line vectors across aligned floor plans and records explicit architectural assessments.
3. **Distinct traces still require source review.** `4207` is wider than modeled `4209`/`4213`; `4208` and `4210` sit across the corridor and have different closet/entry geometry. A room-number or area-only template copy would erase these differences. Their own source paths are now traced and checked on every target floor.
4. **Facilities matching was complete, but use classification was not.** All 446 area records were known. The common RES code cannot distinguish bedrooms from bathroom, laundry, service or common space. Clear fixture evidence excludes the repeated `x203/x204` service spaces; ambiguous spaces remain visible for review.

The floor-2 through floor-6 thin-line vector sets are identical at 0.01 PDF-point precision: 3: 100%, 4: 100%, 5: 100%, 6: 100%. Matching vectors support repeated floor patterns; room labels and official use still require interpretation.

## Remaining likely uses

| Floor | Bedroom candidates | Bathroom/support | Other support | Common/suite | Unknown |
|---|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 | 3 |
| 1 | 19 | 7 | 5 | 5 | 13 |
| 2 | 4 | 14 | 0 | 2 | 1 |
| 3 | 4 | 14 | 0 | 2 | 1 |
| 4 | 4 | 14 | 0 | 2 | 1 |
| 5 | 4 | 14 | 0 | 2 | 1 |
| 6 | 4 | 14 | 0 | 2 | 1 |
| **Total** | **39** | **77** | **5** | **15** | **21** |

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
| 1105 (111), 1107 (132), 1108 (168), 1110 (146), 1112 (147), 1114 (207) | bedroom-candidate | medium | Compact first-floor corridor row resembling the reviewed 1109/1111 bedrooms. Its own door, window, closet and finished faces still need a native first-floor trace. |
| 1118 (220), 1119 (220), 1121 (221), 1123 (211) | bedroom-candidate | high | Repeated first-floor residential-wing rooms with corridor access and exterior exposure; 1123 also has the separately numbered, plan-connected 1123A bathroom. Native first-floor walls and openings remain untraced. |
| 1126 (81), 1127 (80), 1129 (76), 1130 (69), 1131 (68), 1132 (69), 1133 (69) | bathroom-or-support | medium | Small partitioned cluster beside the residential wing, corresponding to plumbing and support clusters on the repeated upper plans. Exact restroom use and parent-door connection need review. |
| 1135 (219), 1137 (219), 1139 (219), 1141 (220), 1143 (218), 1144 (147), 1145 (219), 1146 (146), 1147 (208) | bedroom-candidate | high | Repeated first-floor side-wing bedroom row with corridor doors, exterior windows and ordinary storage recesses; several areas are also printed on the plan. First-floor offsets and columns prevent copying upper-floor geometry without a native trace. |
| 1148 (252) | unknown | medium | Reviewed open allocation boundary, extensive glazing and unusual exterior egress. Existing study trace is withheld until room use and corridor separation are resolved. |
| 1201 (62), 1226 (68), 1228 (68), 1230 (54), 1232 (64) | support-or-auxiliary | low | Small first-floor core or suite compartment, without a reviewed independent bedroom window and corridor door. Inspect fixtures and door connectivity before assigning a narrower use. |
| 1202 (445), 1208 (504), 1217 (1462), 1235 (552), 1236 (482) | common-or-suite | low | Large first-floor common/core or suite-scale space rather than the repeated bedroom footprint. Room-use label, internal partitions and entrances need source review. |
| 1203 (128), 1205 (104), 1209 (117), 1211 (145), 1216 (232), 1217A (166), 1222 (109), 1234 (138), 1235A (168), 1235B (187) | unknown | low | First-floor core or suite compartment with no reviewed door-window-closet evidence; area alone cannot distinguish a bedroom, attached space or support room. Trace its walls and connection to neighboring numbered spaces. |

### Floor 2

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 2125 (327), 2148 (253) | bedroom-candidate | medium | Windowed end/corner room with corridor access in the residential wing. Its structural jogs differ from the simple repeated template, so native boundary, opening and closet review is needed before modeling. |
| 2126 (81), 2127 (80), 2129 (76), 2130 (67), 2131 (66), 2132 (71), 2133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 2201 (478), 2202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 2215 (228), 2217 (294) | bedroom-candidate | high | Windowed corridor room beside the modeled x209/x211/x213 bedroom row; x217 is an end room. Native wall and opening vectors do not yet have a reviewed trace. |
| 2218 (81), 2219 (80), 2221 (80), 2222 (75), 2223 (69), 2224 (67), 2225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 2240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 3

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 3125 (327), 3148 (253) | bedroom-candidate | medium | Windowed end/corner room with corridor access in the residential wing. Its structural jogs differ from the simple repeated template, so native boundary, opening and closet review is needed before modeling. |
| 3126 (81), 3127 (80), 3129 (76), 3130 (67), 3131 (66), 3132 (71), 3133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 3201 (478), 3202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 3215 (228), 3217 (294) | bedroom-candidate | high | Windowed corridor room beside the modeled x209/x211/x213 bedroom row; x217 is an end room. Native wall and opening vectors do not yet have a reviewed trace. |
| 3218 (81), 3219 (80), 3221 (80), 3222 (75), 3223 (69), 3224 (67), 3225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 3240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 4

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 4125 (327), 4148 (253) | bedroom-candidate | medium | Windowed end/corner room with corridor access in the residential wing. Its structural jogs differ from the simple repeated template, so native boundary, opening and closet review is needed before modeling. |
| 4126 (81), 4127 (80), 4129 (76), 4130 (67), 4131 (66), 4132 (71), 4133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 4201 (478), 4202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 4215 (228), 4217 (294) | bedroom-candidate | high | Windowed corridor room beside the modeled x209/x211/x213 bedroom row; x217 is an end room. Native wall and opening vectors do not yet have a reviewed trace. |
| 4218 (81), 4219 (80), 4221 (80), 4222 (75), 4223 (69), 4224 (67), 4225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 4240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 5

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 5125 (327), 5148 (253) | bedroom-candidate | medium | Windowed end/corner room with corridor access in the residential wing. Its structural jogs differ from the simple repeated template, so native boundary, opening and closet review is needed before modeling. |
| 5126 (81), 5127 (80), 5129 (76), 5130 (67), 5131 (66), 5132 (71), 5133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 5201 (478), 5202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 5215 (228), 5217 (294) | bedroom-candidate | high | Windowed corridor room beside the modeled x209/x211/x213 bedroom row; x217 is an end room. Native wall and opening vectors do not yet have a reviewed trace. |
| 5218 (81), 5219 (80), 5221 (80), 5222 (75), 5223 (69), 5224 (67), 5225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 5240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

### Floor 6

| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |
|---|---|---|---|
| 6125 (327), 6148 (253) | bedroom-candidate | medium | Windowed end/corner room with corridor access in the residential wing. Its structural jogs differ from the simple repeated template, so native boundary, opening and closet review is needed before modeling. |
| 6126 (81), 6127 (80), 6129 (76), 6130 (67), 6131 (66), 6132 (71), 6133 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster on the upper-floor plans. These are not independent windowed bedroom footprints; check individual fixture and parent-door connections. |
| 6201 (478), 6202 (653) | common-or-suite | medium | Large open/common-area scale space adjoining the core, unlike the repeated door-window-closet bedrooms. Review the exact lounge, study or other use label and any internal allocation. |
| 6215 (228), 6217 (294) | bedroom-candidate | high | Windowed corridor room beside the modeled x209/x211/x213 bedroom row; x217 is an end room. Native wall and opening vectors do not yet have a reviewed trace. |
| 6218 (81), 6219 (80), 6221 (80), 6222 (75), 6223 (69), 6224 (67), 6225 (69) | bathroom-or-support | medium | Repeated small plumbing/service cluster next to side-wing bedrooms. Plan symbols indicate bathroom or utility use, but individual shared versus attached access still needs checking. |
| 6240 (255) | unknown | low | Distinct end/core room with a bedroom-sized Facilities area but no reviewed independent corridor door, window and closet trace. Inspect the native room outline and use before catalog admission. |

## Source and modeling limits

The five `x147` end bedrooms use a floor-2 native vector selection with exact matching wall and opening paths on floors 3–6. Their traced 216.99 sq. ft. is 1.81% below Facilities 221 sq. ft.; the recorded discrepancy was not fitted away.
The `x206/x207/x208/x210` additions have native corridor doors, exterior windows and two apparent wardrobes. `x207` traces 248.10 versus 247 Facilities sq. ft. and is wider than `x209`; `x208` traces 221.81 versus 221; `x210` traces 222.47 versus 221, with two small source drafting gaps explicitly bridged. All corresponding floor vectors were checked.
The `x203` service spaces show a sink/storage arrangement, while `x204` has an appliance bank. Their aligned plan vectors repeat on floors 2–6; they are excluded from the bedroom selector, though exact official use is unverified.
The first floor has a different calibration and local wall projections. Upper-floor templates did not pass the native vector check for 1136, so 1134/1136/1138/1140 now use two native first-floor source shapes. Their areas differ from Facilities by +0.39% to +0.53%. The remaining probable first-floor bedroom row still needs distinct source traces. The `x125/x148/x215/x217` rooms have windowed residential-wing context but distinct end/corner geometry; the remaining small clusters need fixture and parent-door review.
The four new first-floor rooms have checked one-set default furniture layouts and mirrored options. A two-set template did not fit. The aisle check now applies its floor-edge allowance in room-local coordinates; full aisle obstruction and furniture collision checks remain in force.
Of the 6 reviewed attached spaces, 5 are included in modeled parents. 1123A remains linked to unmodeled 1123. The `x123A` bathroom traced-versus-Facilities area discrepancy also remains open.
No website, browser, screenshot or visual application testing was performed; source overlays and room use still need manual confirmation.
