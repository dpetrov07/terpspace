# Pyon-Chen geometry consistency — 2026-12-06

Run `python3 scripts/room_consistency.py` for the complete JSON report. It compares all 208 generated catalog rooms under translation, quarter turns, and reflection. An exact family requires the same wall vertices, opening centers and widths, and fixture centers and sizes. Near pairs are review leads, not permission to replace target PDF coordinates.

| Finding | Result |
| --- | --- |
| Exact repeated families | 40 families containing 205 rooms; wall and area differences are 0 before and after this audit under the appropriate transform. The existing extraction pipeline has already normalized them. |
| First-floor exceptions | 1109 and 1111 differ from their upper-floor suffixes by 1.68 and 2.59 sq. ft.; 1142 differs by 15.06 sq. ft. and has a distinct stepped window bay. Do not use suffix alone as a template key. |
| 2136 versus 2140 | 4.3 mm maximum wall-vertex difference, 0.275 sq. ft. area difference, both reported as 221 sq. ft. The reviewed 2140 trace identifies a 47.76-point width versus 2136's 47.82 points. Preserve the target-native wall face. |
| 2103 versus 2105 | 4.3 mm maximum wall-vertex difference, 0.199 sq. ft. area difference, both reported as 147 sq. ft. The translated trace allows up to 0.5 PDF point and retains matching target-native wall coordinates. Source overlay review is still needed before treating this as drawing noise. |
| 2234 versus 2238 | Similar envelope, but reported areas differ (146 versus 145 sq. ft.) and their opening/fixture evidence is independently mapped. Keep separate. |
| `x101` corner join | All five modeled `x101` rooms retain the same short 45° drafted corner closure. Its source-overlay review remains pending; straightening it would replace source geometry with a guess. |

The extraction pipeline matches each reused wall and opening against the target PDF. Exact matches already reuse the canonical trace geometry; bounded near matches retain the target's own wall faces and opening points. The PDF scale bar and source checksum are checked separately for each floor. No geometry was resized to match Facilities area. The report intentionally leaves near matches unresolved until the source overlays can distinguish line selection from real architectural offsets.

The report above compares **raw PDF-derived traces**. The planner now uses three approximate shared templates for compatible rooms while retaining those raw traces in `src/data/generated/pyon-chen-ROOM.ts`:

| Planner template | Compatible suffixes on floors 2–6 | Rooms in family | Newly standardized |
| --- | --- | ---: | ---: |
| 2136, two closets | 134–143, 145 | 55 | 40 |
| 2103, one closet | 103, 105, 107, 109, 111 | 25 | 20 |
| 2104, mirrored compact layout | 104, 106, 108, 110 | 20 | 15 |

These three families cover 100 rooms; 75 previously used a different raw footprint. The catalog generator checks matching wall IDs, opening roles, closet IDs, no attached bathroom, at most 130 mm deviation of source wall/fixture points, and at most 8 sq. ft. difference in traced area before using a template. After normalization, each family's modeled wall geometry and opening/closet positions match its canonical room exactly. The room's own reported Facilities area and raw trace remain available. First-floor 1109, 1111 and 1142, attached-bathroom `x123` rooms, and rooms with different wall or closet structures remain separate. Existing saved layouts are not rewritten; a saved placement that no longer fits the shared footprint falls back to the checked default under the current loader.
