#!/usr/bin/env python3
"""Build reviewed bedroom candidates by PDF/room number; never infer room use from area."""
import argparse
import copy
import hashlib
import html
import json
import math
from pathlib import Path
from types import SimpleNamespace

INVENTORY = Path('floor_plans/room_inventory.json')
FACILITIES_AREAS = Path('floor_plans/pyon-chen-facilities-areas.json')
BLOCKERS = {'kitchen', 'counters-and-sink', 'lounge', 'laundry', 'trash', 'bathroom', 'mechanical', 'specialized-fixtures'}


def eligible(entry):
    review = entry['roomUse']
    return review['status'] == 'likely-bedroom' and not BLOCKERS.intersection(review['warnings'])


def read_source(pdf, inventory):
    import pymupdf as fitz
    source = inventory['sources'][pdf]
    if hashlib.sha256(Path(pdf).read_bytes()).hexdigest() != source['sha256']:
        raise ValueError(f'{pdf} changed: review the drawing and update its checksum')
    page = fitz.open(pdf)[source['page'] - 1]
    bars = []
    for drawing in page.get_drawings():
        bounds = drawing['rect'] * page.rotation_matrix
        if drawing['fill'] is not None and 10 < bounds.width and 3 < bounds.height < 6 and 360 < bounds.y0 < 390 and 390 < bounds.x0 < 530:
            bars.append(bounds)
    a, b = source['scale']['start'], source['scale']['end']
    if not bars or abs(min(r.x0 for r in bars) - a[0]) > 0.02 or abs(max(r.x1 for r in bars) - b[0]) > 0.02:
        raise ValueError(f'{pdf}: scale-bar geometry differs; recalibrate before reuse')
    return source, page


def lines(page):
    result = []
    for path, drawing in enumerate(page.get_drawings()):
        if drawing['width'] is None or drawing['width'] > 0.1:
            continue
        for item, value in enumerate(drawing['items']):
            if value[0] == 'l':
                points = tuple((round(p.x, 2), round(p.y, 2)) for p in (v * page.rotation_matrix for v in value[1:3]))
                if math.dist(*points) > 0.05:
                    result.append((points, path, item))
    return result


def derive(entry, inventory, areas):
    """Reuse a translated trace only after native wall and opening evidence matches."""
    template = json.loads(Path(entry['template']).read_text())
    attached_rooms = entry.get('attachedRooms', {})
    if {space['roomNumber'] for space in template.get('attachedSpaces', [])} != set(attached_rooms):
        if template.get('attachedSpaces'):
            raise ValueError(f"{entry['room']}: attached spaces need explicit reviewed target room numbers")
    template_room = template['roomLabel']
    if template_room in areas and entry['room'] in areas and areas[template_room] != areas[entry['room']]:
        raise ValueError(f"{entry['room']}: reported area differs from template {template_room}; review the proposed reuse")
    _, source_page = read_source(template['pdf'], inventory)
    target_source, target_page = read_source(entry['pdf'], inventory)
    source_lines, target_lines = lines(source_page), lines(target_page)
    target_index = {tuple(sorted(p)): (path, item) for p, path, item in target_lines}
    target_points = {p for points, _, _ in target_lines for p in points}
    dx, dy = entry['translationPdfPoints']

    def shift(p):
        return [round(p[0] + dx, 2), round(p[1] + dy, 2)]

    def matched(points):
        return tuple(sorted(tuple(shift(p)) for p in points)) in target_index

    trace = copy.deepcopy(template)
    verified = 0
    if 'boundaryPaths' in template:
        target_paths = []
        drawings = source_page.get_drawings()
        for selection in template['boundaryPaths']:
            spec = {'path': selection} if isinstance(selection, int) else selection
            items = drawings[spec['path']]['items']
            selected = spec.get('items', range(len(items)))
            for item in selected:
                v = items[item]
                if v[0] != 'l':
                    raise ValueError('Only straight selected paths can be transferred')
                points = tuple((round(p.x, 2), round(p.y, 2)) for p in (p * source_page.rotation_matrix for p in v[1:3]))
                key = tuple(sorted(tuple(shift(p)) for p in points))
                if key not in target_index:
                    raise ValueError(f"{entry['room']}: a selected wall does not match; make a separate trace")
                path, index = target_index[key]
                target_paths.append({**spec, 'path': path, 'items': [index], 'id': spec.get('id', f"path-{spec['path']}")})
                verified += 1
        trace['boundaryPaths'] = target_paths
    else:
        interrupted = {o['wallId'] for o in template['openings']}
        for a, b in zip(template['boundary'], template['boundary'][1:] + template['boundary'][:1]):
            if a['wallId'] not in interrupted:
                if not matched((a['point'], b['point'])):
                    raise ValueError(f"{entry['room']}: boundary differs; make a separate trace")
                verified += 1
        for v in trace['boundary']:
            v['point'] = shift(v['point'])
    for bridge in trace.get('boundaryBridges', []):
        bridge['span'] = [shift(p) for p in bridge['span']]

    def source_span(spec):
        if 'span' in spec:
            return spec['span']
        item = source_page.get_drawings()[spec['spanPath']]['items'][0]
        return [[p.x, p.y] for p in (v * source_page.rotation_matrix for v in item[1:3])]

    feature_count = 0
    for original, opening in zip(template['openings'], trace['openings']):
        override = entry.get('openingOverrides', {}).get(original['id'])
        if override:
            opening.update(copy.deepcopy(override))
            if not all(tuple(p) in target_points for p in opening['span']):
                raise ValueError(f"{entry['room']}: reviewed override lacks target jamb evidence")
            features = ([opening['innerSpan']] if 'innerSpan' in opening else []) + ([opening['leaf']['span']] if 'leaf' in opening else [])
            for feature in features:
                near = [points for points, _, _ in target_lines if min(
                    max(math.dist(a, b) for a, b in zip(points, feature)),
                    max(math.dist(a, b) for a, b in zip(reversed(points), feature))) <= 0.65]
                if not near:
                    raise ValueError(f"{entry['room']}: reviewed feature override lacks target vector evidence")
                feature_count += len(near)
            continue
        span = source_span(original)
        if not all(tuple(shift(p)) in target_points for p in span):
            raise ValueError(f"{entry['room']}: opening jamb evidence differs")
        opening['span'] = [shift(p) for p in span]
        opening.pop('spanPath', None)
        for feature in ([original['innerSpan']] if 'innerSpan' in original else []) + ([source_span(original['leaf'])] if 'leaf' in original else []):
            near = []
            for points, _, _ in source_lines:
                error = min(max(math.dist(a, b) for a, b in zip(points, feature)), max(math.dist(a, b) for a, b in zip(reversed(points), feature)))
                if error <= 0.65:
                    near.append(points)
            if not near or not all(matched(points) for points in near):
                raise ValueError(f"{entry['room']}: leaf/window feature differs; review openings separately")
            feature_count += len(near)
        if 'innerSpan' in opening:
            opening['innerSpan'] = [shift(p) for p in original['innerSpan']]
        if 'leaf' in opening:
            opening['leaf']['span'] = [shift(p) for p in source_span(original['leaf'])]
            opening['leaf'].pop('spanPath', None)
            opening['leaf']['hinge'] = shift(original['leaf']['hinge'])
    for fixture in trace.get('fixtures', []):
        fixture['corners'] = [shift(p) for p in fixture['corners']]
    for space in trace.get('attachedSpaces', []):
        source_room = space['roomNumber']
        target_room = attached_rooms[source_room]
        target_vector_paths = []
        for path in space['vectorPaths']:
            items = source_page.get_drawings()[path]['items']
            if len(items) != 1 or items[0][0] != 'l':
                raise ValueError(f"{source_room}: attached-space vector selection needs one straight segment")
            points = tuple((round(p.x, 2), round(p.y, 2)) for p in (v * source_page.rotation_matrix for v in items[0][1:3]))
            key = tuple(sorted(tuple(shift(p)) for p in points))
            if key not in target_index:
                raise ValueError(f"{target_room}: attached-space wall, door or fixture vector differs")
            target_vector_paths.append(target_index[key][0])
        space['vectorPaths'] = target_vector_paths
        for wall in space['boundary']:
            wall['point'] = shift(wall['point'])
            wall['wallId'] = wall['wallId'].replace(source_room, target_room)
        for fixture in space.get('fixtures', []):
            fixture['corners'] = [shift(p) for p in fixture['corners']]
            fixture['id'] = fixture['id'].replace(source_room, target_room)
        space['roomNumber'] = target_room
        space['boundaryNotes'] = space['boundaryNotes'].replace(source_room, target_room).replace(template['drawing'].split(',')[0], target_source['drawing'].split(',')[0])
        space.pop('reportedArea', None)
    if 'origin' in trace:
        trace['origin'] = shift(template['origin'])
    trace['crop'] = [*shift(template['crop'][:2]), *shift(template['crop'][2:])]
    trace.update(pdf=entry['pdf'], sha256=target_source['sha256'], page=target_source['page'], scale=target_source['scale'],
                 roomLabel=entry['room'], drawing=target_source['drawing'], description=entry['description'])
    reviewed_notes = template['boundaryNotes']
    for source_room, target_room in attached_rooms.items():
        reviewed_notes = reviewed_notes.replace(source_room, target_room)
    reviewed_notes = reviewed_notes.replace(template['roomLabel'], entry['room'])
    trace['boundaryNotes'] = f"Target PDF matches {verified} selected boundary segments, opening jamb endpoints and {feature_count} leaf/window segments under the reviewed translation. Room label/use still require separate review. " + reviewed_notes
    trace.setdefault('limitations', 'Scale-derived plan geometry; ceiling, opening heights, sill and furniture assignment remain unverified. Height defaults are visualization placeholders.')
    trace['derivation'] = {'template': entry['template'], 'sourceSha256': template['sha256'], 'translationPdfPoints': [dx, dy],
                           'boundarySegmentsMatched': verified, 'openingFeatureSegmentsMatched': feature_count,
                           'reviewedOpeningOverrides': list(entry.get('openingOverrides', {}))}
    # Room areas and diagnostic path IDs never transfer to another room.
    trace.pop('reportedArea', None)
    trace.pop('observedVectorPaths', None)
    if 'reportedArea' in entry:
        trace['reportedArea'] = entry['reportedArea']
    Path(entry['trace']).write_text(json.dumps(trace, indent=2) + '\n')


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
        records.append('  { geometry: ' + name + ', notes: ' + json.dumps(notes, indent=2) + ' }')
    Path('src/data/generated/room-catalog.ts').write_text('// Generated by scripts/room_pipeline.py from reviewed room_inventory.json.\n' + '\n'.join(imports) + '\n\nexport const roomCatalog = [\n' + ',\n'.join(records) + '\n] as const;\n')
    print(f'Catalog: {len(records)} reviewed likely-bedroom candidates; excluded/uncertain spaces omitted')


def extract(entry, inventory, areas, area_source, review_dir):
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
    geometry = convert(SimpleNamespace(trace=entry['trace'], out=f'src/data/generated/{stem}.ts', preview=str(review_dir / f"{entry['room']}.png")))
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
    p = sub.add_parser('build', help='Regenerate all likely-bedroom candidates, review report and catalog wiring')
    p.add_argument('--review-dir', default='/tmp/umd-bedroom-review')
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
    report = [extract(e, inventory, areas, area_source, review_dir) for e in entries]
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
    (review_dir / 'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Bedroom geometry review</title><style>body{font:15px system-ui;max-width:1100px;margin:30px auto}img{max-width:100%;max-height:700px}article{border-top:1px solid #aaa;padding:20px 0}</style><h1>Source geometry review</h1><p>Green: boundary. Orange: door span. Blue: window span. Gray dashed: allocation edge. These crops are local review artifacts. Area agreement does not establish room use.</p>' + ''.join(cards))
    write_index(inventory)
    print(f'Review: {review_dir / "index.html"}')


if __name__ == '__main__':
    main()
