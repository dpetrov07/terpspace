#!/usr/bin/env python3
"""Build reviewed bedroom candidates by PDF/room number; never infer room use from area."""
import argparse
import csv
import html
import json
import math
import subprocess
from pathlib import Path
from types import SimpleNamespace
from room_template import derive, read_source
from geometry_templates import centered_opening, template_groups, transformed_template_groups, transformed_geometry

INVENTORY = Path('floor_plans/pyon-chen/inventory.json')
FACILITIES_AREAS = Path('floor_plans/pyon-chen/facilities.json')
BLOCKERS = {'kitchen', 'counters-and-sink', 'lounge', 'laundry', 'trash', 'bathroom', 'mechanical', 'specialized-fixtures'}
PREFERRED_TEMPLATES = ('2136', '2103', '2104')
GEOMETRY_PREFIX = 'pyon-chen'
CATALOG = Path('src/data/generated/room-catalog.ts')
ALLOW_TRANSFORMS = False


def geometry_path(room):
    return Path(f'src/data/generated/{GEOMETRY_PREFIX}-{room}.ts')


def generated_geometry(room):
    path = geometry_path(room)
    return json.loads(path.read_text().split(' = ', 1)[1].rsplit(';', 1)[0])


def eligible(entry):
    review = entry['roomUse']
    return review['status'] == 'likely-bedroom' and not BLOCKERS.intersection(review.get('warnings', []))


def write_index(inventory):
    imports, records = [], []
    missing = [entry['room'] for entry in inventory['rooms'] if eligible(entry) and
               (not entry.get('geometryReviewedAt') or not entry.get('trace') or
                not Path(entry['trace']).exists() or not geometry_path(entry['room']).exists())]
    if missing:
        raise ValueError(f'Likely bedrooms missing reviewed geometry: {", ".join(missing)}')
    models = {entry['room']: generated_geometry(entry['room']) for entry in inventory['rooms']
              if eligible(entry)}
    groups = transformed_template_groups(models, PREFERRED_TEMPLATES) if ALLOW_TRANSFORMS else template_groups(models, PREFERRED_TEMPLATES)
    shared = {room: (canonical, members[room] if ALLOW_TRANSFORMS else None)
              for canonical, members in groups for room in members if room != canonical}
    for entry in inventory['rooms']:
        if not eligible(entry) or not entry.get('geometryReviewedAt') or 'trace' not in entry:
            continue
        trace = json.loads(Path(entry['trace']).read_text())
        stem = geometry_path(entry['room']).stem
        if not geometry_path(entry['room']).exists():
            continue
        name = f'geometry{len(records)}'
        imports.append(f'import {{ geometry as {name} }} from "./{stem}";')
        notes = {'pdf': entry['pdf'], 'roomLabel': entry['room'], 'drawing': trace['drawing'],
                 'description': entry.get('description', trace.get('description', 'Reviewed bedroom candidate')),
                 'boundaryNotes': trace['boundaryNotes'],
                 'limitations': trace.get('limitations', 'Ceiling and opening heights are retained visualization placeholders.'),
                 'roomUse': entry['roomUse'], 'geometryReviewedAt': entry['geometryReviewedAt'],
                 'overlayReview': entry.get('overlayReview', 'pending')}
        if entry.get('intendedOccupancy') in (1, 2):
            notes['intendedOccupancy'] = entry['intendedOccupancy']
        family = shared.get(entry['room'])
        if family:
            canonical, match = family
            notes['boundaryNotes'] += f' Planner geometry uses the approximate shared {canonical} room template; this room\'s original traced geometry and area comparison remain in its generated source file.'
            normalized_area = generated_geometry(canonical)['areaCheck'].copy()
            if ALLOW_TRANSFORMS:
                normalized = transformed_geometry(models[canonical], models[entry['room']], match)
                walls, openings, fixtures = (normalized[key] for key in ('walls', 'openings', 'fixtures'))
                notes['familyCanonical'] = canonical
                notes['familyTransform'] = {'mirror': match['mirror'], 'quarterTurns': match['turns']}
            else:
                canonical_walls = {wall['id']: wall for wall in models[canonical]['walls']}
                walls, fixtures = None, None
                openings = [centered_opening(opening, canonical_walls[opening['wallId']]) for opening in models[entry['room']]['openings']]
            reported = generated_geometry(entry['room']).get('reportedArea', {}).get('squareFeet')
            if reported:
                normalized_area.update(reportedSquareFeet=reported,
                                       differenceSquareFeet=round(normalized_area['tracedSquareFeet'] - reported, 4),
                                       differencePercent=round((normalized_area['tracedSquareFeet'] - reported) / reported * 100, 4))
            if ALLOW_TRANSFORMS:
                records.append('  { geometry: { ...' + name + ', walls: ' + json.dumps(walls) + ', openings: ' + json.dumps(openings) + ', fixtures: ' + json.dumps(fixtures) + ', areaCheck: ' + json.dumps(normalized_area) + ' }, notes: ' + json.dumps(notes, indent=2) + ' }')
            else:
                records.append('  { geometry: { ...' + name + f', walls: shared{canonical}.walls, openings: ' + json.dumps(openings) + f', fixtures: shared{canonical}.fixtures, areaCheck: ' + json.dumps(normalized_area) + ' }, notes: ' + json.dumps(notes, indent=2) + ' }')
        else:
            records.append('  { geometry: ' + name + ', notes: ' + json.dumps(notes, indent=2) + ' }')
    shared_imports = '' if ALLOW_TRANSFORMS else '\n'.join(f'import {{ geometry as shared{name} }} from "./{GEOMETRY_PREFIX}-{name}";' for name, _ in groups)
    catalog = CATALOG
    content = '// Generated by scripts/room_pipeline.py from reviewed inventory.json.\n' + shared_imports + '\n' + '\n'.join(imports) + '\n\nexport const roomCatalog = [\n' + ',\n'.join(records) + '\n] as const;\n'
    if not catalog.exists() or catalog.read_text() != content:
        catalog.write_text(content)
    print(f'Catalog: {len(records)} reviewed likely-bedroom candidates; {sum(len(members) for _, members in groups)} in {len(groups)} shared families; excluded/uncertain spaces omitted')


def extract(entry, inventory, areas, area_source, review_dir, preview=True):
    from plan_geometry import convert, write_geometry
    if not eligible(entry):
        raise ValueError(f"{entry['room']}: excluded or uncertain room use; no residential catalog entry created")
    read_source(entry['pdf'], inventory)
    if 'template' in entry:
        trace_file = Path(entry['trace'])
        sources = [INVENTORY, Path(entry['template']), Path(entry['pdf']), Path('scripts/room_template.py')]
        if not trace_file.exists() or trace_file.stat().st_mtime < max(source.stat().st_mtime for source in sources):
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
    review_dir.mkdir(parents=True, exist_ok=True)
    output = geometry_path(entry['room'])
    model_path = Path(f'floor_plans/{GEOMETRY_PREFIX}/generated/models/{entry["room"]}.json')
    dependencies = [trace_path if entry['room'] in areas else Path(entry['trace']), Path(entry['pdf']),
                    Path('scripts/plan_geometry.py'), Path('scripts/geometry_templates.py')]
    if not preview and model_path.exists() and model_path.stat().st_mtime >= max(path.stat().st_mtime for path in dependencies):
        geometry = json.loads(model_path.read_text())
        write_geometry(output, geometry)
    else:
        geometry = convert(SimpleNamespace(trace=entry['trace'], out=str(output), preview=str(review_dir / f"{entry['room']}.png") if preview else None))
        model_path.parent.mkdir(parents=True, exist_ok=True)
        model_path.write_text(json.dumps(geometry) + '\n')
    if entry.get('allowAreaDifference') and abs(geometry['areaCheck'].get('differencePercent', math.inf)) > 2:
        output.unlink(missing_ok=True)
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
    parser.add_argument('--config', help='Building config; omit for the existing Pyon-Chen catalog')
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
    global INVENTORY, FACILITIES_AREAS, PREFERRED_TEMPLATES, GEOMETRY_PREFIX, CATALOG, ALLOW_TRANSFORMS
    if args.config:
        config = json.loads(Path(args.config).read_text())
        INVENTORY = Path(config['inventory'])
        FACILITIES_AREAS = Path(config['facilities']) if config.get('facilities') else None
        GEOMETRY_PREFIX = config['buildingId']
        CATALOG = Path(config.get('catalog', f'src/data/generated/{GEOMETRY_PREFIX}-room-catalog.ts'))
        PREFERRED_TEMPLATES = tuple(config.get('preferredTemplates', ()))
        ALLOW_TRANSFORMS = config.get('allowTransforms', True)
    inventory = json.loads(INVENTORY.read_text())
    if FACILITIES_AREAS and FACILITIES_AREAS.suffix == '.csv':
        with FACILITIES_AREAS.open(newline='') as stream:
            values = {row['room']: float(row['squareFeet']) for row in csv.DictReader(stream)}
        area_source = {'squareFeetByRoom': values, 'source': str(FACILITIES_AREAS),
                       'areaBasis': 'Facilities area basis not supplied; never fit geometry to these values.'}
    else:
        area_source = json.loads(FACILITIES_AREAS.read_text()) if FACILITIES_AREAS else {'squareFeetByRoom': {}}
    areas = area_source.get('squareFeetByRoom') or {room: record['squareFeet'] for room, record in area_source.get('rooms', {}).items()}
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
            parser.error('Room not reviewed/indexed. Use plan_geometry.py inspect, then add source evidence and a room-use decision to inventory.json; no room is guessed from its number.')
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
    if args.command == "build":
        write_index(inventory)
        subprocess.run(['node', 'scripts/publish_room_catalog.cjs', GEOMETRY_PREFIX, '--clean-intermediates'], check=True)
    print(f'{"Report" if args.no_preview else "Review"}: {review_dir / ("report.json" if args.no_preview else "index.html")}')


if __name__ == '__main__':
    main()
