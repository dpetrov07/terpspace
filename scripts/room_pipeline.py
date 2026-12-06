#!/usr/bin/env python3
"""Build reviewed bedroom candidates by PDF/room number; never infer room use from area."""
import argparse
import html
import json
import math
from pathlib import Path
from types import SimpleNamespace
from room_template import derive, read_source

INVENTORY = Path('floor_plans/room_inventory.json')
FACILITIES_AREAS = Path('floor_plans/pyon-chen-facilities-areas.json')
BLOCKERS = {'kitchen', 'counters-and-sink', 'lounge', 'laundry', 'trash', 'bathroom', 'mechanical', 'specialized-fixtures'}
SHARED_FOOTPRINTS = {
    '2136': {134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 145},
    '2103': {103, 105, 107, 109, 111},
    '2104': {104, 106, 108, 110},
}


def generated_geometry(room):
    path = Path(f'src/data/generated/pyon-chen-{room}.ts')
    return json.loads(path.read_text().split(' = ', 1)[1].rsplit(';', 1)[0])


def shared_footprint(room):
    if len(room) != 4 or room[0] not in '23456':
        return None
    canonical = next((name for name, suffixes in SHARED_FOOTPRINTS.items() if int(room[1:]) in suffixes), None)
    if canonical is None or room == canonical:
        return None
    source, target = generated_geometry(canonical), generated_geometry(room)
    if target.get('attachedSpaces') or [wall['id'] for wall in target['walls']] != [wall['id'] for wall in source['walls']]:
        raise ValueError(f'{room}: shared footprint has different walls or attached spaces')
    if [(opening['kind'], opening['wallId']) for opening in target['openings']] != [(opening['kind'], opening['wallId']) for opening in source['openings']]:
        raise ValueError(f'{room}: shared footprint has different openings')
    if [fixture['id'] for fixture in target['fixtures']] != [fixture['id'] for fixture in source['fixtures']]:
        raise ValueError(f'{room}: shared footprint has different closets')
    if max(math.dist(tuple(a['start'].values()), tuple(b['start'].values())) for a, b in zip(source['walls'], target['walls'])) > 0.13:
        raise ValueError(f'{room}: shared footprint wall offset exceeds 130 mm')
    if abs(source['areaCheck']['tracedSquareFeet'] - target['areaCheck']['tracedSquareFeet']) > 8:
        raise ValueError(f'{room}: shared footprint area differs by more than 8 sq. ft.')
    if any(abs(a['offset'] - b['offset']) > 0.13 or abs(a['width'] - b['width']) > 0.13 for a, b in zip(source['openings'], target['openings'])):
        raise ValueError(f'{room}: shared footprint opening offset exceeds 130 mm')
    if any(max(abs(a[key] - b[key]) for key in ('x', 'z', 'width', 'depth')) > 0.13 for a, b in zip(source['fixtures'], target['fixtures'])):
        raise ValueError(f'{room}: shared footprint closet offset exceeds 130 mm')
    return canonical


def eligible(entry):
    review = entry['roomUse']
    return review['status'] == 'likely-bedroom' and not BLOCKERS.intersection(review['warnings'])


def write_index(inventory):
    imports, records = [], []
    for entry in inventory['rooms']:
        if not eligible(entry) or not entry.get('geometryReviewedAt') or 'trace' not in entry:
            continue
        trace = json.loads(Path(entry['trace']).read_text())
        stem = Path(entry['trace']).stem
        if not Path(f'src/data/generated/{stem}.ts').exists():
            continue
        name = f'geometry{len(records)}'
        imports.append(f'import {{ geometry as {name} }} from "./{stem}";')
        notes = {'pdf': entry['pdf'], 'roomLabel': entry['room'], 'drawing': trace['drawing'],
                 'description': entry.get('description', trace.get('description', 'Reviewed bedroom candidate')),
                 'boundaryNotes': trace['boundaryNotes'],
                 'limitations': trace.get('limitations', 'Ceiling and opening heights are retained visualization placeholders.'),
                 'roomUse': entry['roomUse'], 'geometryReviewedAt': entry['geometryReviewedAt'],
                 'overlayReview': entry.get('overlayReview', 'pending')}
        canonical = shared_footprint(entry['room'])
        if canonical:
            notes['boundaryNotes'] += f' Planner geometry uses the approximate shared {canonical} room template; this room\'s original traced geometry and area comparison remain in its generated source file.'
            normalized_area = generated_geometry(canonical)['areaCheck'].copy()
            reported = generated_geometry(entry['room']).get('reportedArea', {}).get('squareFeet')
            if reported:
                normalized_area.update(reportedSquareFeet=reported,
                                       differenceSquareFeet=round(normalized_area['tracedSquareFeet'] - reported, 4),
                                       differencePercent=round((normalized_area['tracedSquareFeet'] - reported) / reported * 100, 4))
            records.append('  { geometry: { ...' + name + f', walls: shared{canonical}.walls, openings: shared{canonical}.openings, fixtures: shared{canonical}.fixtures, areaCheck: ' + json.dumps(normalized_area) + ' }, notes: ' + json.dumps(notes, indent=2) + ' }')
        else:
            records.append('  { geometry: ' + name + ', notes: ' + json.dumps(notes, indent=2) + ' }')
    shared_imports = '\n'.join(f'import {{ geometry as shared{name} }} from "./pyon-chen-{name}";' for name in SHARED_FOOTPRINTS)
    Path('src/data/generated/room-catalog.ts').write_text('// Generated by scripts/room_pipeline.py from reviewed room_inventory.json.\n' + shared_imports + '\n' + '\n'.join(imports) + '\n\nexport const roomCatalog = [\n' + ',\n'.join(records) + '\n] as const;\n')
    print(f'Catalog: {len(records)} reviewed likely-bedroom candidates; excluded/uncertain spaces omitted')


def extract(entry, inventory, areas, area_source, review_dir, preview=True):
    from plan_geometry import convert
    if not eligible(entry):
        raise ValueError(f"{entry['room']}: excluded or uncertain room use; no residential catalog entry created")
    read_source(entry['pdf'], inventory)
    if 'template' in entry:
        derive(entry, inventory, areas)
    if entry['room'] in areas:
        trace_path = Path(entry['trace'])
        trace = json.loads(trace_path.read_text())
        def reported(room):
            return {'squareFeet': areas[room], 'provenance': area_source['source'],
                    'reference': str(FACILITIES_AREAS), 'areaBasis': area_source['areaBasis']}
        reported_main = reported(entry['room'])
        changed = trace.get('reportedArea') != reported_main
        trace['reportedArea'] = reported_main
        for space in trace.get('attachedSpaces', []):
            if space['roomNumber'] in areas and space.get('reportedArea') != reported(space['roomNumber']):
                space['reportedArea'] = reported(space['roomNumber'])
                changed = True
        if changed:
            trace_path.write_text(json.dumps(trace, indent=2) + '\n')
    stem = Path(entry['trace']).stem
    review_dir.mkdir(parents=True, exist_ok=True)
    geometry = convert(SimpleNamespace(trace=entry['trace'], out=f'src/data/generated/{stem}.ts', preview=str(review_dir / f"{entry['room']}.png") if preview else None))
    if entry.get('allowAreaDifference') and abs(geometry['areaCheck'].get('differencePercent', math.inf)) > 2:
        Path(f'src/data/generated/{stem}.ts').unlink(missing_ok=True)
        raise ValueError(f"{entry['room']}: target trace differs from its Facilities area by more than 2%; review before catalog inclusion")
    attached = []
    for space in geometry.get('attachedSpaces', []):
        row = {'room': space['roomNumber'], 'tracedSquareFeet': space['tracedSquareFeet']}
        if 'reportedArea' in space:
            reported = space['reportedArea']['squareFeet']
            row.update(reportedSquareFeet=reported, differencePercent=round((space['tracedSquareFeet'] - reported) / reported * 100, 4))
        attached.append(row)
    return {'pdf': entry['pdf'], 'room': entry['room'], 'roomUse': entry['roomUse'],
            'geometryReviewedAt': entry.get('geometryReviewedAt'), **geometry['areaCheck'], 'attachedSpaces': attached}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    p = sub.add_parser('extract', help='Generate a reviewed candidate by source PDF and room number')
    p.add_argument('pdf'); p.add_argument('room')
    p.add_argument('--review-dir', default='/tmp/umd-bedroom-review')
    p.add_argument('--no-preview', action='store_true')
    p = sub.add_parser('build', help='Regenerate all likely-bedroom candidates, review report and catalog wiring')
    p.add_argument('--review-dir', default='/tmp/umd-bedroom-review')
    p.add_argument('--no-preview', action='store_true')
    p = sub.add_parser('list', help='List known rooms and screening decisions')
    p.add_argument('--all', action='store_true')
    p = sub.add_parser('areas', help='Inspect Facilities area and possible repeated room numbers; size flags request review only')
    p.add_argument('room', nargs='?')
    args = parser.parse_args()
    inventory = json.loads(INVENTORY.read_text())
    area_source = json.loads(FACILITIES_AREAS.read_text())
    areas = area_source['squareFeetByRoom']
    if args.command == 'areas':
        if args.room:
            if args.room not in areas:
                parser.error(f'{args.room}: no Facilities area record')
            matches = [room for room, size in areas.items() if room != args.room and room[1:] == args.room[1:] and size == areas[args.room]]
            print(f"{args.room}: {areas[args.room]} sq. ft.; same-suffix/area candidates: {', '.join(matches) or 'none'}")
            print('Candidates require separate room-use review and target-PDF vector/opening checks.')
        else:
            print(f'{len(areas)} Facilities area records; size outliers (<=100 or >=300) and reviewed non-bedroom cases:')
            indexed = {entry['room']: entry for entry in inventory['rooms']}
            for room, size in areas.items():
                review = indexed.get(room, {}).get('roomUse')
                if size <= 100 or size >= 300 or (review and review['status'] != 'likely-bedroom'):
                    relation = indexed[room].get('parentRoom') or indexed[room].get('adjacentRoom') if review else None
                    evidence = f"; plan review: {review['status']} ({', '.join(review['warnings'])})" if review else '; plan use unreviewed'
                    if relation:
                        evidence += f'; related room {relation}'
                    print(f'{room}: {size} sq. ft.{evidence}')
        return
    if args.command == 'list':
        for entry in inventory['rooms']:
            if args.all or eligible(entry):
                relation = f"parent={entry['parentRoom']}" if 'parentRoom' in entry else f"adjacent={entry['adjacentRoom']}" if 'adjacentRoom' in entry else ''
                print(entry['pdf'], entry['room'], entry['roomUse']['status'], ', '.join(entry['roomUse']['warnings']), relation)
        return
    review_dir = Path(args.review_dir)
    if args.command == 'extract':
        entries = [e for e in inventory['rooms'] if e['pdf'] == args.pdf and e['room'] == args.room]
        if not entries:
            parser.error('Room not reviewed/indexed. Use plan_geometry.py inspect, then add source evidence and a room-use decision to room_inventory.json; no room is guessed from its number.')
    else:
        entries = [e for e in inventory['rooms'] if eligible(e)]
    report = [extract(e, inventory, areas, area_source, review_dir, preview=not args.no_preview) for e in entries]
    (review_dir / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    cards = []
    for row in report:
        text = f"{row['pdf']} / {row['room']}: {row['tracedSquareFeet']:.2f} sq. ft.; {row['roomUse']['status']}."
        if 'differencePercent' in row:
            text += f" Reported {row['reportedSquareFeet']}; difference {row['differencePercent']:+.2f}%."
        for space in row['attachedSpaces']:
            text += f" Attached {space['room']}: {space['tracedSquareFeet']:.2f} sq. ft."
            if 'differencePercent' in space:
                text += f" vs reported {space['reportedSquareFeet']} ({space['differencePercent']:+.2f}%; review area basis)."
        cards.append(f'<article><h2>{html.escape(text)}</h2><img src="{row["room"]}.png" alt="Source overlay for {row["room"]}"><p>{html.escape(" ".join(row["roomUse"]["evidence"]))}</p></article>')
    if not args.no_preview:
        (review_dir / 'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Bedroom geometry review</title><style>body{font:15px system-ui;max-width:1100px;margin:30px auto}img{max-width:100%;max-height:700px}article{border-top:1px solid #aaa;padding:20px 0}</style><h1>Source geometry review</h1><p>Green: boundary. Orange: door span. Blue: window span. Gray dashed: allocation edge. These crops are local review artifacts. Area agreement does not establish room use.</p>' + ''.join(cards))
    write_index(inventory)
    print(f'{"Report" if args.no_preview else "Review"}: {review_dir / ("report.json" if args.no_preview else "index.html")}')


if __name__ == '__main__':
    main()
