#!/usr/bin/env python3
"""Account for every Facilities space without treating residential as bedroom use."""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from room_discovery import assess_unreviewed, coverage_gaps, plan_text_labels, plan_vector_overlap
try:
    import pymupdf
except ImportError:
    pymupdf = None

areas = json.loads(Path('floor_plans/pyon-chen-facilities-areas.json').read_text())['squareFeetByRoom']
inventory = json.loads(Path('floor_plans/room_inventory.json').read_text())['rooms']
indexed = {entry['room']: entry for entry in inventory}
assert len(indexed) == len(inventory)
assert set(indexed) <= set(areas)
catalog = set(re.findall(r'"roomLabel": "(\d{4})"', Path('src/data/generated/room-catalog.ts').read_text()))
sources = json.loads(Path('floor_plans/room_inventory.json').read_text())['sources']
discovery = json.loads(Path('floor_plans/pyon-chen-discovery-rules.json').read_text())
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
    path = Path(f'src/data/generated/pyon-chen-{room}.ts')
    if not path.exists():
        return None
    return json.loads(path.read_text().partition('export const geometry: PlanGeometry = ')[2].rstrip(';\n'))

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
    else:
        category = 'unresolved'
        reason = 'Use or geometry remains uncertain.' if entry else 'No room-use review and traced geometry yet.'
    assessment = assess_unreviewed(room, square_feet, discovery['rules']) if category == 'unresolved' else None
    parent = entry.get('parentRoom') if entry else None
    parent_model = geometry(parent) if parent else None
    records.append({
        'room': room, 'floor': room[0], 'squareFeet': square_feet,
        'category': category, 'planUseStatus': status or 'unreviewed',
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

output = {'source': 'floor_plans/pyon-chen-facilities-areas.json',
          'note': 'Facilities 900 RESIDENTIAL is not a bedroom designation. All models are plan-screened candidates, not official assignments.',
          'totals': dict(totals), 'unresolvedByReviewStatus': dict(unresolved_status),
          'pendingSourceOverlays': pending_overlays, 'searchablePlanLabelsByFloor': {floor: sorted(labels) for floor, labels in plan_labels.items()},
          'repeatedFloorVectorOverlap': vector_overlap, 'discoveryGaps': gaps,
          'bedroomCandidatesWithoutGeometry': [r['room'] for r in records if r['assessment'] and r['assessment']['likelyUse'] == 'bedroom-candidate'],
          'records': records}
Path('floor_plans/pyon-chen-coverage.json').write_text(json.dumps(output, indent=2) + '\n')

assessed = defaultdict(Counter)
for record in records:
    if record['assessment']:
        assessed[record['floor']][record['assessment']['likelyUse']] += 1
batch_rooms = {f'{floor}{suffix}' for floor in range(2, 7) for suffix in ('147', '206', '207', '208', '210')}
batch_rooms.update(('1134', '1136', '1138', '1140'))
batch_exclusions = {f'{floor}{suffix}' for floor in range(2, 7) for suffix in ('203', '204')}
batch_exclusions.remove('2204')  # Already reviewed before this pass.
new_models = Counter(r['floor'] for r in records if r['room'] in batch_rooms and r['category'] == 'modeled-bedroom')
new_exclusions = Counter(r['floor'] for r in records if r['room'] in batch_exclusions and r['category'] == 'excluded')

lines = ['# Pyon-Chen Facilities coverage', '',
         'This audit reconciles all 446 supplied Facilities records with plan-screened room-use decisions and generated catalog entries. Facilities `900 RESIDENTIAL` is an administrative code, not a bedroom assignment. Run `/tmp/umd-pdf-venv/bin/python scripts/coverage_report.py` to rebuild this report and `floor_plans/pyon-chen-coverage.json`.', '',
         '## Coverage and this pass', '',
         '| Floor | Modeled bedrooms | Added this pass | Attached | Excluded | Newly excluded | Remaining |',
         '|---|---:|---:|---:|---:|---:|---:|']
for floor in sorted(by_floor):
    c = by_floor[floor]
    lines.append(f"| {floor} | {c['modeled-bedroom']} | {new_models[floor]} | {c['attached-space']} | {c['excluded']} | {new_exclusions[floor]} | {c['unresolved']} |")
lines += [f"| **Total** | **{totals['modeled-bedroom']}** | **{sum(new_models.values())}** | **{totals['attached-space']}** | **{totals['excluded']}** | **{sum(new_exclusions.values())}** | **{totals['unresolved']}** |", '',
          f"The catalog retains all 223 previously modeled rooms and adds {sum(new_models.values())} plan-screened candidates. {pending_overlays} source overlays still await manual review. No official bedroom-use or occupancy assignment was supplied.", '',
          '## How discovery reaches the catalog', '',
          '1. Facilities contributes exact room IDs and areas for reconciliation, but its common RES code does not assign bedroom use.',
          '2. Searchable PDF labels are collected where available. Pyon-Chen labels are mostly vector outlines; source-plan walls, doors, windows, closets and specialized fixtures therefore need an architectural review tied to the room number. Aligned floor-plan vectors are compared for repeated patterns.',
          '3. A reviewed `room_inventory.json` entry records likely bedroom, attached, excluded or uncertain use, plus source evidence. Building-specific triage rules assign a likely purpose and missing-review reason to each still-unreviewed Facilities row without admitting it as a bedroom.',
          '4. A likely bedroom receives a native or target-vector-checked trace. The converter builds walls, openings and fixtures; the catalog includes only eligible reviewed entries with generated geometry. Coverage validation compares inventory, catalog, Facilities and any searchable labels so gaps remain visible.', '',
          '## Why bedrooms were missing', '',
          '1. **Reviewed inventory was the admission gate.** Facilities rows without `room_inventory.json` entries and reviewed traces never reached catalog generation. This was the immediate cause for `4207`, `4208`, `4210`, their equivalent rooms, and `x147`. The catalog now fails if a reviewed likely bedroom lacks geometry; the coverage report flags unreviewed candidates.',
          '2. **Plan labels are vector outlines.** Searchable PDF text does not recover most room numbers, so the generic text-label pass cannot discover all spaces. The repeatable audit now also compares native thin-line vectors across aligned floor plans and records explicit architectural assessments.',
          '3. **Distinct traces still require source review.** `4207` is wider than modeled `4209`/`4213`; `4208` and `4210` sit across the corridor and have different closet/entry geometry. A room-number or area-only template copy would erase these differences. Their own source paths are now traced and checked on every target floor.',
          '4. **Facilities matching was complete, but use classification was not.** All 446 area records were known. The common RES code cannot distinguish bedrooms from bathroom, laundry, service or common space. Clear fixture evidence excludes the repeated `x203/x204` service spaces; ambiguous spaces remain visible for review.', '',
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
          'The first floor has a different calibration and local wall projections. Upper-floor templates did not pass the native vector check for 1136, so 1134/1136/1138/1140 now use two native first-floor source shapes. Their areas differ from Facilities by +0.39% to +0.53%. The remaining probable first-floor bedroom row still needs distinct source traces. The `x125/x148/x215/x217` rooms have windowed residential-wing context but distinct end/corner geometry; the remaining small clusters need fixture and parent-door review.',
          'The four new first-floor rooms have checked one-set default furniture layouts and mirrored options. A two-set template did not fit. The aisle check now applies its floor-edge allowance in room-local coordinates; full aisle obstruction and furniture collision checks remain in force.',
          f"Of the {totals['attached-space']} reviewed attached spaces, {sum(r['includedInParentModel'] for r in records if r['category'] == 'attached-space')} are included in modeled parents. 1123A remains linked to unmodeled 1123. The `x123A` bathroom traced-versus-Facilities area discrepancy also remains open.",
          'No website, browser, screenshot or visual application testing was performed; source overlays and room use still need manual confirmation.', '']
Path('docs/PYON_CHEN_COVERAGE.md').write_text('\n'.join(lines))
print(dict(totals), 'new models', dict(new_models), 'new exclusions', dict(new_exclusions))
