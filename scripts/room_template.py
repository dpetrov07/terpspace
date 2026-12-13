"""PDF vector matching and reviewed trace translation shared by room pipelines."""
import copy
import hashlib
import json
import math
from pathlib import Path

_source_pages = {}
_source_lines = {}

def read_source(pdf, inventory):
    import pymupdf as fitz
    if pdf in _source_pages:
        return _source_pages[pdf]
    source = inventory['sources'][pdf]
    if hashlib.sha256(Path(pdf).read_bytes()).hexdigest() != source['sha256']:
        raise ValueError(f'{pdf} changed: review the drawing and update its checksum')
    page = fitz.open(pdf)[source['page'] - 1]
    if 'pointsPerFoot' in source['scale']:
        if source['scale']['pointsPerFoot'] <= 0 or source['scale']['label'] not in page.get_text():
            raise ValueError(f'{pdf}: printed scale differs; recalibrate before reuse')
        _source_pages[pdf] = (source, page)
        return source, page
    a, b = source['scale']['start'], source['scale']['end']
    if source['scale']['feet'] <= 0 or math.dist(a, b) < 10:
        raise ValueError(f'{pdf}: invalid scale-bar calibration')
    rotation = page.rotation_matrix
    endpoints = [False, False]
    for drawing in page.get_drawings():
        bounds = drawing['rect'] * rotation
        for index, point in enumerate((a, b)):
            if abs(bounds.x0 - point[0]) < 0.1 or abs(bounds.x1 - point[0]) < 0.1:
                if abs(bounds.y0 - point[1]) < 0.1 or abs(bounds.y1 - point[1]) < 0.1:
                    endpoints[index] = True
        if all(endpoints):
            break
    if not all(endpoints):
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
    destination = Path(entry['trace'])
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists():
        previous = json.loads(destination.read_text())
        previous.pop('reportedArea', None)
        for space in previous.get('attachedSpaces', []):
            space.pop('reportedArea', None)
        if previous == trace:
            return
    destination.write_text(json.dumps(trace, indent=2) + '\n')


