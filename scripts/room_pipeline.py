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
_source_pages = {}
_source_lines = {}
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


def read_source(pdf, inventory):
    import pymupdf as fitz
    if pdf in _source_pages:
        return _source_pages[pdf]
    source = inventory['sources'][pdf]
    if hashlib.sha256(Path(pdf).read_bytes()).hexdigest() != source['sha256']:
        raise ValueError(f'{pdf} changed: review the drawing and update its checksum')
    page = fitz.open(pdf)[source['page'] - 1]
    bars = []
    rotation = page.rotation_matrix
    for drawing in page.get_drawings():
        bounds = drawing['rect'] * rotation
        if drawing['fill'] is not None and 10 < bounds.width and 3 < bounds.height < 6 and 360 < bounds.y0 < 390 and 390 < bounds.x0 < 530:
            bars.append(bounds)
    a, b = source['scale']['start'], source['scale']['end']
    if not bars or abs(min(r.x0 for r in bars) - a[0]) > 0.02 or abs(max(r.x1 for r in bars) - b[0]) > 0.02:
        raise ValueError(f'{pdf}: scale-bar geometry differs; recalibrate before reuse')
    _source_pages[pdf] = (source, page)
    return source, page


def lines(page):
    result = []
    rotation = page.rotation_matrix
    for path, drawing in enumerate(page.get_drawings()):
        if drawing['width'] is None or drawing['width'] > 0.1:
            continue
        for item, value in enumerate(drawing['items']):
            if value[0] == 'l':
                points = tuple((round(p.x, 2), round(p.y, 2)) for p in (v * rotation for v in value[1:3]))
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
    if template_room in areas and entry['room'] in areas and areas[template_room] != areas[entry['room']] and not entry.get('allowAreaDifference'):
        raise ValueError(f"{entry['room']}: reported area differs from template {template_room}; review the proposed reuse")
    _, source_page = read_source(template['pdf'], inventory)
    target_source, target_page = read_source(entry['pdf'], inventory)
    if template['pdf'] not in _source_lines:
        _source_lines[template['pdf']] = lines(source_page)
    if entry['pdf'] not in _source_lines:
        _source_lines[entry['pdf']] = lines(target_page)
    source_lines, target_lines = _source_lines[template['pdf']], _source_lines[entry['pdf']]
    target_index = {tuple(sorted(p)): (path, item) for p, path, item in target_lines}
    target_points = {p for points, _, _ in target_lines for p in points}
    dx, dy = entry['translationPdfPoints']
    tolerance = entry.get('vectorTolerancePdfPoints', 0)
    point_map = {}

    def shift(p):
        return [round(p[0] + dx, 2), round(p[1] + dy, 2)]

    def matched(points):
        return tuple(sorted(tuple(shift(p)) for p in points)) in target_index

    def target_line(points):
        shifted = [tuple(shift(p)) for p in points]
        exact = target_index.get(tuple(sorted(shifted)))
        if exact:
            return exact, shifted
        if not tolerance:
            return None
        candidates = []
        for target, path, item in target_lines:
            for oriented in (target, target[::-1]):
                error = max(math.dist(a, b) for a, b in zip(shifted, oriented))
                if error <= tolerance:
                    if any(point_map.get(source_point, target_point) != target_point for source_point, target_point in zip(shifted, oriented)):
                        continue
                    normal = max(abs(a[1] - b[1]) for a, b in zip(shifted, oriented)) if abs(shifted[0][0] - shifted[1][0]) > abs(shifted[0][1] - shifted[1][1]) else max(abs(a[0] - b[0]) for a, b in zip(shifted, oriented))
                    candidates.append((error + 5 * normal, path, item, oriented))
        if not candidates:
            return None
        _, path, item, oriented = min(candidates)
        return (path, item), oriented

    def target_point(point):
        if not tolerance:
            return shift(point)
        shifted = tuple(shift(point))
        if shifted in point_map:
            return list(point_map[shifted])
        if shifted in target_points:
            return list(shifted)
        if tolerance:
            candidates = [(math.dist(shifted, p), p) for p in target_points if math.dist(shifted, p) <= tolerance]
            if candidates:
                return list(min(candidates)[1])
        raise ValueError(f"{entry['room']}: target feature endpoint {shifted} lacks vector evidence")

    def fixture_point(point):
        if not tolerance:
            return shift(point)
        shifted = tuple(shift(point))
        if shifted in point_map:
            return list(point_map[shifted])
        xs = {mapped[0] for source, mapped in point_map.items() if source[0] == shifted[0]}
        ys = {mapped[1] for source, mapped in point_map.items() if source[1] == shifted[1]}
        if len(xs) != 1 or len(ys) != 1:
            raise ValueError(f"{entry['room']}: fixture corner lacks two reviewed wall axes")
        return [xs.pop(), ys.pop()]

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
                match = target_line(points)
                if not match:
                    raise ValueError(f"{entry['room']}: a selected wall does not match; make a separate trace")
                (path, index), target_points_for_line = match
                for source_point, target_point_for_line in zip(points, target_points_for_line):
                    key = tuple(shift(source_point))
                    if key in point_map and point_map[key] != target_point_for_line:
                        raise ValueError(f"{entry['room']}: adjacent target walls disagree")
                    point_map[key] = target_point_for_line
                target_paths.append({**spec, 'path': path, 'items': [index], 'id': spec.get('id', f"path-{spec['path']}")})
                verified += 1
        trace['boundaryPaths'] = target_paths
    else:
        interrupted = {o['wallId'] for o in template['openings']}
        segments = [(a['point'], b['point']) for a, b in zip(template['boundary'], template['boundary'][1:] + template['boundary'][:1]) if a['wallId'] not in interrupted]
        if tolerance:
            options = []
            for segment in segments:
                shifted = [tuple(shift(p)) for p in segment]
                possible = []
                horizontal = abs(shifted[0][0] - shifted[1][0]) > abs(shifted[0][1] - shifted[1][1])
                for target, path, item in target_lines:
                    for oriented in (target, target[::-1]):
                        error = max(math.dist(a, b) for a, b in zip(shifted, oriented))
                        if error > tolerance:
                            continue
                        normal = max(abs(a[1] - b[1]) if horizontal else abs(a[0] - b[0]) for a, b in zip(shifted, oriented))
                        possible.append((error + 5 * normal, oriented))
                if not possible:
                    raise ValueError(f"{entry['room']}: boundary differs; make a separate trace")
                options.append(sorted(possible)[:8])
            best = [math.inf, None]
            def choose(index, mapping, cost):
                if cost >= best[0]:
                    return
                if index == len(segments):
                    best[:] = [cost, mapping]
                    return
                for penalty, target in options[index]:
                    pairs = [(tuple(shift(source)), point) for source, point in zip(segments[index], target)]
                    if any(key in mapping and mapping[key] != value for key, value in pairs):
                        continue
                    choose(index + 1, {**mapping, **dict(pairs)}, cost + penalty)
            choose(0, {}, 0)
            if best[1] is None:
                raise ValueError(f"{entry['room']}: adjacent target walls disagree")
            point_map.update(best[1])
            verified = len(segments)
        else:
            for segment in segments:
                if not matched(segment):
                    raise ValueError(f"{entry['room']}: boundary differs; make a separate trace")
                verified += 1
        for v in trace['boundary']:
            v['point'] = target_point(v['point'])
    for bridge in trace.get('boundaryBridges', []):
        bridge['span'] = [target_point(p) for p in bridge['span']]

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
        if not all(tuple(target_point(p)) in target_points for p in span):
            raise ValueError(f"{entry['room']}: opening jamb evidence differs")
        opening['span'] = [target_point(p) for p in span]
        opening.pop('spanPath', None)
        for feature in ([original['innerSpan']] if 'innerSpan' in original else []) + ([source_span(original['leaf'])] if 'leaf' in original else []):
            near = []
            for points, _, _ in source_lines:
                error = min(max(math.dist(a, b) for a, b in zip(points, feature)), max(math.dist(a, b) for a, b in zip(reversed(points), feature)))
                if error <= 0.65:
                    near.append(points)
            if not near or not all(target_line(points) for points in near):
                raise ValueError(f"{entry['room']}: leaf/window feature differs; review openings separately")
            feature_count += len(near)
        if 'innerSpan' in opening:
            if tolerance:
                match = target_line(original['innerSpan'])
                if not match:
                    raise ValueError(f"{entry['room']}: inner window symbol differs")
                opening['innerSpan'] = [list(p) for p in match[1]]
            else:
                opening['innerSpan'] = [shift(p) for p in original['innerSpan']]
        if 'leaf' in opening:
            source_leaf = source_span(original['leaf'])
            if tolerance:
                match = target_line(source_leaf)
                if not match:
                    raise ValueError(f"{entry['room']}: door leaf differs")
                opening['leaf']['span'] = [list(p) for p in match[1]]
            else:
                opening['leaf']['span'] = [shift(p) for p in source_leaf]
            opening['leaf'].pop('spanPath', None)
            if tolerance:
                hinge_index = min(range(2), key=lambda i: math.dist(source_leaf[i], original['leaf']['hinge']))
                opening['leaf']['hinge'] = opening['leaf']['span'][hinge_index]
            else:
                opening['leaf']['hinge'] = shift(original['leaf']['hinge'])
    for fixture in trace.get('fixtures', []):
        fixture['corners'] = [fixture_point(p) for p in fixture['corners']]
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
    match_note = f"Target PDF vectors checked within {tolerance} PDF point and target coordinates retained" if tolerance else 'Target PDF vectors match exactly'
    trace['boundaryNotes'] = f"{match_note}: {verified} selected boundary segments, opening jamb endpoints and {feature_count} leaf/window segments. Room label/use still require separate review. " + reviewed_notes
    trace.setdefault('limitations', 'Scale-derived plan geometry; ceiling, opening heights, sill and furniture assignment remain unverified. Height defaults are visualization placeholders.')
    trace['derivation'] = {'template': entry['template'], 'sourceSha256': template['sha256'], 'translationPdfPoints': [dx, dy],
                           'boundarySegmentsMatched': verified, 'openingFeatureSegmentsMatched': feature_count,
                           'reviewedOpeningOverrides': list(entry.get('openingOverrides', {})),
                           'vectorTolerancePdfPoints': tolerance}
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
