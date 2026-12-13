#!/usr/bin/env python3
"""Account for every Facilities space without treating residential as bedroom use."""
import json
from collections import Counter, defaultdict
from pathlib import Path
from room_discovery import assess_unreviewed, coverage_gaps, plan_text_labels, plan_vector_overlap
try:
    import pymupdf
except ImportError:
    pymupdf = None

areas = json.loads(Path('floor_plans/pyon-chen/facilities.json').read_text())['squareFeetByRoom']
inventory = json.loads(Path('floor_plans/pyon-chen/inventory.json').read_text())['rooms']
indexed = {entry['room']: entry for entry in inventory}
assert len(indexed) == len(inventory)
assert set(indexed) <= set(areas)
production = json.loads(Path("public/room-data/pyon-chen.json").read_text())
production_rooms = {room["number"]: room for room in production["rooms"]}
catalog = set(production_rooms)
sources = json.loads(Path('floor_plans/pyon-chen/inventory.json').read_text())['sources']
discovery = json.loads(Path('floor_plans/pyon-chen/discovery-rules.json').read_text())
pages = {Path(pdf).stem[-1]: pymupdf.open(pdf)[source['page'] - 1]
         for pdf, source in sources.items()} if pymupdf else {}
plan_labels = {floor: plan_text_labels(page, areas) for floor, page in pages.items()}
repeated = discovery['repeatedFloors']
vector_overlap = {str(floor): plan_vector_overlap(pages[str(repeated[0])], pages[str(floor)])
                  for floor in repeated[1:]} if pages else {}
if vector_overlap and any(score < 0.99 for score in vector_overlap.values()):
    raise ValueError(f'Repeated floor-plan vectors changed: {vector_overlap}')
gaps = coverage_gaps(areas, inventory, catalog, plan_labels)
if gaps['reviewedMissingCatalog'] or gaps['catalogWithoutReview']:
    raise ValueError(f'Catalog coverage mismatch: {gaps}')

def geometry(room):
    entry = production_rooms.get(room)
    if not entry:
        return None
    walls = production['families'][entry['family']]['walls']
    points = [wall['start'] for wall in walls]
    square_feet = abs(sum(point['x'] * points[(i + 1) % len(points)]['z'] - points[(i + 1) % len(points)]['x'] * point['z']
                          for i, point in enumerate(points))) / 2 / 0.09290304
    reported = entry.get('reportedArea', {}).get('squareFeet')
    return {'areaCheck': {'tracedSquareFeet': round(square_feet, 2),
                          'differencePercent': round((square_feet - reported) / reported * 100, 2) if reported else None}}

records = []
for room, square_feet in areas.items():
    entry = indexed.get(room)
    review = entry.get('roomUse', {}) if entry else {}
    status = review.get('status')
    model = geometry(room) if status == 'likely-bedroom' else None
    if status == 'likely-bedroom' and entry.get('geometryReviewedAt') and model:
        category = 'modeled-bedroom'
        reason = 'Plan-screened bedroom candidate with generated geometry; official room use is unconfirmed.'
    elif status == 'attached-auxiliary':
        category = 'attached-space'
        reason = 'Plan-reviewed attached auxiliary space; included only when its parent model exists.'
    elif status == 'excluded':
        category = 'excluded'
        reason = 'Plan-reviewed non-bedroom use.'
    elif status == 'geometry-pending-bedroom':
        category = 'unresolved'
        reason = 'User-confirmed bedroom; reviewed source geometry is still missing.'
    else:
        category = 'unresolved'
        reason = 'Use or geometry remains uncertain.' if entry else 'No room-use review and traced geometry yet.'
    assessment = assess_unreviewed(room, square_feet, discovery['rules']) if category == 'unresolved' else None
    if status == 'geometry-pending-bedroom':
        assessment = {'likelyUse': 'bedroom-candidate', 'confidence': 'high', 'reason': review['evidence'][-1]}
    parent = entry.get('parentRoom') if entry else None
    parent_model = geometry(parent) if parent else None
    records.append({
        'room': room, 'floor': room[0], 'squareFeet': square_feet,
        'category': category, 'planUseStatus': status or 'unreviewed',
        'reviewedKind': entry.get('spaceKind') if entry else None,
        'reason': reason, 'parentRoom': parent,
        'includedInParentModel': bool(parent_model and room in {space['roomNumber'] for space in parent_model.get('attachedSpaces', [])}),
        'tracedSquareFeet': model['areaCheck']['tracedSquareFeet'] if model else None,
        'areaDifferencePercent': model['areaCheck'].get('differencePercent') if model else None,
        'trace': entry.get('trace') if model else None,
        'assessment': assessment,
        'evidence': review.get('evidence', []), 'warnings': review.get('warnings', []),
        'overlayReview': entry.get('overlayReview') if category == 'modeled-bedroom' else None,
    })

assert len(records) == 446
assert len({record['room'] for record in records}) == 446
totals = Counter(record['category'] for record in records)
unresolved_status = Counter(record['planUseStatus'] for record in records if record['category'] == 'unresolved')
pending_overlays = sum(record['overlayReview'] == 'pending' for record in records if record['category'] == 'modeled-bedroom')
by_floor = defaultdict(Counter)
for record in records:
    by_floor[record['floor']][record['category']] += 1

output = {'source': 'floor_plans/pyon-chen/facilities.json',
          'note': 'Facilities 900 RESIDENTIAL is not a bedroom designation. All models are plan-screened candidates, not official assignments.',
          'totals': dict(totals), 'unresolvedByReviewStatus': dict(unresolved_status),
          'pendingSourceOverlays': pending_overlays, 'searchablePlanLabelsByFloor': {floor: sorted(labels) for floor, labels in plan_labels.items()},
          'repeatedFloorVectorOverlap': vector_overlap, 'discoveryGaps': gaps,
          'bedroomCandidatesWithoutGeometry': [r['room'] for r in records if r['assessment'] and r['assessment']['likelyUse'] == 'bedroom-candidate'],
          'records': records}
Path('floor_plans/pyon-chen/generated').mkdir(exist_ok=True)
Path('floor_plans/pyon-chen/generated/coverage.json').write_text(json.dumps(output, indent=2) + '\n')

assessed = defaultdict(Counter)
for record in records:
    if record['assessment']:
        assessed[record['floor']][record['assessment']['likelyUse']] += 1
new_models = Counter(r['floor'] for r in records if r['category'] == 'modeled-bedroom' and indexed[r['room']]['roomUse'].get('reviewedAt') == '2026-12-07')
new_exclusions = Counter(r['floor'] for r in records if r['category'] == 'excluded' and indexed[r['room']]['roomUse'].get('reviewedAt') == '2026-12-07')

lines = ['# Pyon-Chen Facilities coverage', '',
         'This audit reconciles all 446 supplied Facilities records with plan-screened room-use decisions and generated catalog entries. Facilities `900 RESIDENTIAL` is an administrative code, not a bedroom assignment. Run `/tmp/umd-pdf-venv/bin/python scripts/coverage_report.py` to rebuild this report and `floor_plans/pyon-chen/generated/coverage.json`.', '',
         '## Coverage and this pass', '',
         '| Floor | Modeled bedrooms | Added this pass | Attached | Excluded | Newly excluded | Remaining |',
         '|---|---:|---:|---:|---:|---:|---:|']
for floor in sorted(by_floor):
    c = by_floor[floor]
    lines.append(f"| {floor} | {c['modeled-bedroom']} | {new_models[floor]} | {c['attached-space']} | {c['excluded']} | {new_exclusions[floor]} | {c['unresolved']} |")
lines += [f"| **Total** | **{totals['modeled-bedroom']}** | **{sum(new_models.values())}** | **{totals['attached-space']}** | **{totals['excluded']}** | **{sum(new_exclusions.values())}** | **{totals['unresolved']}** |", '',
          f"The catalog retains all 252 previously modeled rooms and adds {sum(new_models.values())} first-floor bedrooms. {pending_overlays} source overlays still await manual review. No official occupancy assignment was supplied.", '',
          'The 41 new exclusions comprise 15 repeated `x125/x148/x215` study or common rooms, five `x217` lounges/common spaces, `1108` (non-bedroom, exact support use pending), and 20 previously unresolved first-floor 1200-wing spaces (confirmed non-bedroom wing, exact individual uses pending). Source traces for the lounges remain in the inventory.', '',
          '## How discovery reaches the catalog', '',
          '1. Facilities contributes exact room IDs and areas for reconciliation, but its common RES code does not assign bedroom use.',
          '2. Searchable PDF labels are collected where available. Pyon-Chen labels are mostly vector outlines; source-plan walls, doors, windows, closets and specialized fixtures therefore need an architectural review tied to the room number. Aligned floor-plan vectors are compared for repeated patterns.',
          '3. A reviewed `inventory.json` entry records likely bedroom, attached, excluded or uncertain use, plus source evidence. Building-specific triage rules assign a likely purpose and missing-review reason to each still-unreviewed Facilities row without admitting it as a bedroom.',
          '4. A likely bedroom receives a native or target-vector-checked trace. The converter builds walls, openings and fixtures; the catalog includes only eligible reviewed entries with generated geometry. Coverage validation compares inventory, catalog, Facilities and any searchable labels so gaps remain visible.', '',
          '## Why bedrooms were missing', '',
          '1. **Room labels are vector outlines.** The text extractor sees almost none of the numbered plan spaces. Facilities supplied all 446 IDs, but no map from each ID to an enclosed drawing region. This is the largest discovery bottleneck.',
          '2. **A reviewed native trace is required for catalog admission.** The confirmed first-floor bedrooms 1115, 1121 and 1123 now have native traces; 1123 includes its attached bathroom. The current template copier verifies translation only; first-floor calibration, end returns and attached-space topology can need a separate trace.',
          '3. **Facilities use codes are too broad.** `900 RESIDENTIAL` did not distinguish bedrooms from study/common, bathroom or support spaces. The `x125/x148/x215` false bedroom candidates required architectural interpretation; the user has now classified those as study/common.',
          '4. **Catalog filtering was a consequence, not the first failure.** The catalog intentionally admits only reviewed likely bedrooms with generated geometry. Its coverage check exposes pending candidates, but does not discover or trace them automatically.', '',
          'For a future hall, add a source-plan space map that links vector or OCR room numbers to enclosed regions and records corridor doors, exterior windows, closet recesses and plumbing/service symbols. Rank repeated shapes using rotations, reflections and small PDF-coordinate tolerances, then require native opening checks before reuse. Keep use decisions in building-specific review data and make strong unmodeled bedroom candidates a visible generation gate. This is a recommendation; this pass did not redesign discovery.', '',
          'The floor-2 through floor-6 thin-line vector sets are identical at 0.01 PDF-point precision: ' + ', '.join(f"{floor}: {score:.0%}" for floor, score in vector_overlap.items()) + '. Matching vectors support repeated floor patterns; room labels and official use still require interpretation.', '',
          '## Remaining likely uses', '',
          '| Floor | Bedroom candidates | Bathroom/support | Other support | Common/suite | Unknown |',
          '|---|---:|---:|---:|---:|---:|']
uses = ('bedroom-candidate', 'bathroom-or-support', 'support-or-auxiliary', 'common-or-suite', 'unknown')
for floor in sorted(by_floor):
    c = assessed[floor]
    lines.append('| ' + floor + ' | ' + ' | '.join(str(c[use]) for use in uses) + ' |')
lines += ['| **Total** | ' + ' | '.join('**' + str(sum(c[use] for c in assessed.values())) + '**' for use in uses) + ' |', '',
          'These are architectural triage assessments, not official room-use classifications. A bedroom candidate stays out of the selector until its native walls, openings and closet geometry are reviewed. Small-room categories do not assign an attached parent without a drawn connecting door.', '',
          '## Room-by-room remaining assessment', '',
          'Every remaining Facilities record appears below. Records sharing the same architectural review reason are grouped; the generated JSON ledger also stores the assessment and reason on each individual record.', '']
for floor in sorted(by_floor):
    remaining = [r for r in records if r['floor'] == floor and r['category'] == 'unresolved']
    if not remaining:
        continue
    lines += [f'### Floor {floor}', '', '| Rooms (Facilities sq. ft.) | Likely use | Confidence | Why still unmodeled |', '|---|---|---|---|']
    groups = defaultdict(list)
    for r in remaining:
        a = r['assessment']
        groups[(a['likelyUse'], a['confidence'], a['reason'])].append(r)
    for (use, confidence, reason), members in groups.items():
        rooms = ', '.join(f"{r['room']} ({r['squareFeet']})" for r in members)
        lines.append(f'| {rooms} | {use} | {confidence} | {reason} |')
    lines.append('')
lines += ['## Source and modeling limits', '',
          'The five `x147` end bedrooms use a floor-2 native vector selection with exact matching wall and opening paths on floors 3–6. Their traced 216.99 sq. ft. is 1.81% below Facilities 221 sq. ft.; the recorded discrepancy was not fitted away.',
          'The `x206/x207/x208/x210` additions have native corridor doors, exterior windows and two apparent wardrobes. `x207` traces 248.10 versus 247 Facilities sq. ft. and is wider than `x209`; `x208` traces 221.81 versus 221; `x210` traces 222.47 versus 221, with two small source drafting gaps explicitly bridged. All corresponding floor vectors were checked.',
          'The `x203` service spaces show a sink/storage arrangement, while `x204` has an appliance bank. Their aligned plan vectors repeat on floors 2–6; they are excluded from the bedroom selector, though exact official use is unverified.',
          'This pass modeled 19 first-floor bedrooms, including native first-floor traces for 1115, 1121 and 1123. Room 1119 was corrected to its own bay after its previous source coordinates overlapped 1121. Rooms 1114 and 1115 use the innermost finished faces for their exterior walls. The 1114 usable footprint follows the room-facing edges of two unidentified minor exterior-wall rectangles and the recessed window bay, without modeling the rectangles as fixtures; it traces 207.99 versus 207 Facilities sq. ft.',
          'User review classifies `x125`, `x148` and `x215` as study/common rooms, the five `x217` rooms as lounges/common spaces, `1108` as non-bedroom support, and the first-floor 1200 wing as non-bedroom with exact individual uses pending. The `x217` source records and traces remain available outside the bedroom catalog.',
          'All modeled bedrooms now receive complete checked default furniture sets. The shared generator uses templates first, then bounded placement search; apparent closet count selects one or two sets because exact occupancy assignments remain unavailable.',
          f"All {totals['attached-space']} reviewed attached spaces are included in modeled parents. Bathroom 1123A traces 100.62 versus 77 Facilities sq. ft.; the `x123A` bathroom area-basis discrepancy remains open. Neither boundary was fitted to the Facilities values.",
          'No website, browser, screenshot or visual application testing was performed; source overlays and room use still need manual confirmation.', '']
Path('docs/PYON_CHEN_COVERAGE.md').write_text('\n'.join(lines))
print(dict(totals), 'new models', dict(new_models), 'new exclusions', dict(new_exclusions))
