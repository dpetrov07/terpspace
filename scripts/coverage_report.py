#!/usr/bin/env python3
"""Account for every Facilities space without treating residential as bedroom use."""
import json
from collections import Counter, defaultdict
from pathlib import Path

areas = json.loads(Path('floor_plans/pyon-chen-facilities-areas.json').read_text())['squareFeetByRoom']
inventory = json.loads(Path('floor_plans/room_inventory.json').read_text())['rooms']
indexed = {entry['room']: entry for entry in inventory}
assert len(indexed) == len(inventory)
assert set(indexed) <= set(areas)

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
          'pendingSourceOverlays': pending_overlays, 'records': records}
Path('floor_plans/pyon-chen-coverage.json').write_text(json.dumps(output, indent=2) + '\n')

lines = ['# Pyon-Chen Facilities coverage', '',
         'This ledger accounts for all 446 user-supplied Facilities records classified `900 RESIDENTIAL`. That classification does not identify bedrooms. Run `npm run generate:rooms` to recreate `floor_plans/pyon-chen-coverage.json` with the exact status and evidence for each room.', '',
         '| Floor | Modeled bedrooms | Attached spaces | Excluded | Unresolved | Total |',
         '|---|---:|---:|---:|---:|---:|']
for floor in sorted(by_floor):
    counts = by_floor[floor]
    lines.append(f"| {floor} | {counts['modeled-bedroom']} | {counts['attached-space']} | {counts['excluded']} | {counts['unresolved']} | {sum(counts.values())} |")
lines += [f"| **Total** | **{totals['modeled-bedroom']}** | **{totals['attached-space']}** | **{totals['excluded']}** | **{totals['unresolved']}** | **446** |", '',
          f'Modeled bedrooms have scale-derived wall, door, window and apparent wardrobe geometry. Their occupancy and official use are unconfirmed. {pending_overlays} source overlays remain pending review; visual inspection was excluded from this work.', '',
          f"Of the {totals['attached-space']} reviewed attached spaces, {sum(r['includedInParentModel'] for r in records if r['category'] == 'attached-space')} are included in modeled parents. Room 1123A is linked to unmodeled 1123 and remains a parent-model task.", '',
          'Reviewed attached spaces: ' + ', '.join(r['room'] for r in records if r['category'] == 'attached-space') + '.', '',
          'Reviewed exclusions: ' + ', '.join(sorted(r['room'] for r in records if r['category'] == 'excluded')) + '.', '',
          f"Unresolved includes {unresolved_status['uncertain']} plan-reviewed uncertain space{'s' if unresolved_status['uncertain'] != 1 else ''} and {unresolved_status['unreviewed']} records without a use or geometry review. Their Facilities area, room number and residential code alone cannot establish bedroom use. See the JSON ledger for every room and its review status.", '',
          '## Remaining records by floor and reported area', '',
          '| Floor | Under 100 sq. ft. | 100–199 | 200–299 | 300+ |',
          '|---|---:|---:|---:|---:|']
for floor in sorted(by_floor):
    remaining = [r['squareFeet'] for r in records if r['floor'] == floor and r['category'] == 'unresolved']
    lines.append(f"| {floor} | {sum(a < 100 for a in remaining)} | {sum(100 <= a < 200 for a in remaining)} | {sum(200 <= a < 300 for a in remaining)} | {sum(a >= 300 for a in remaining)} |")
lines += ['', 'The repeated `x112` spaces (147 sq. ft.) need a separate compact trace: the floor-2 vector outline measured 143.11 sq. ft. (−2.64% from Facilities), so it was withheld. The repeated `x147` end rooms (221 sq. ft.) did not pass the current boundary reuse check; a provisional floor-2 outline differed by −2.19% and was withheld. Other repeated 200–299 sq. ft. corridor and wing rooms may share geometry, but area and room suffix alone do not prove that.', '',
          'The 66–81 sq. ft. `x126–x133` and `x218–x225` clusters still need plan-use and parent-door review. The large `x201/x202` spaces (478/653 sq. ft.) have no supported bedroom assignment. First-floor and ground-floor records need separate review.', '',
          '## Manual review', '',
          '- Determine official room uses and occupancy from an authorized housing or Facilities source, especially the unreviewed records and small numbered spaces.',
          '- Inspect pending source overlays and furniture/wardrobe orientation for the modeled candidates.',
          '- Check the repeated `x101` area convention: the native outline is 147.99 versus 145 Facilities sq. ft. (+2.06%); its 0.34-PDF-point drafted corner gap is explicitly bridged in the source trace.',
          '- Trace distinct bedroom shapes that did not pass vector template reuse, including the remaining central row and end rooms. Confirm parent assignments for the excluded `1235C/D/F/G` and `x202A` auxiliary spaces if they later enter a parent model.',
          '- Model 1123 with its connected 1123A bathroom; resolve the x123A bathroom area-basis discrepancy.', '']
Path('docs/PYON_CHEN_COVERAGE.md').write_text('\n'.join(lines))
print(dict(totals))
