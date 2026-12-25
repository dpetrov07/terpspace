#!/usr/bin/env python3
"""Inspect PDF vectors or convert a manually reviewed trace into room geometry."""
import argparse
import hashlib
import json
from pathlib import Path
import math

import pymupdf as fitz
from geometry_templates import centered_opening


def area(points):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) / 2


def validate_floor(points, label):
    """Reject a crossed or repeated floor edge before it reaches Three.js."""
    edges = list(zip(points, points[1:] + points[:1]))
    if len(set(map(tuple, points))) != len(points) or any(math.dist(a, b) < 1e-5 for a, b in edges):
        raise ValueError(f'{label}: repeated or zero-length floor edge')

    def cross(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    for i, (a, b) in enumerate(edges):
        for j, (c, d) in enumerate(edges[i + 2:], i + 2):
            if i == 0 and j == len(edges) - 1:
                continue
            if cross(a, b, c) * cross(a, b, d) < -1e-8 and cross(c, d, a) * cross(c, d, b) < -1e-8:
                raise ValueError(f'{label}: floor edges cross')


def covered_by_main_wall(wall, main_walls):
    """Attached space keeps this wall for its floor loop but the parent draws it."""
    dx = wall['end']['x'] - wall['start']['x']
    dz = wall['end']['z'] - wall['start']['z']
    length = math.hypot(dx, dz)
    ux, uz = dx / length, dz / length
    spans = []
    for main in main_walls:
        if main.get('kind') == 'allocation' or main.get('height', 'default') is None:
            continue
        projected = []
        for point in (main['start'], main['end']):
            x, z = point['x'] - wall['start']['x'], point['z'] - wall['start']['z']
            projected.append((x * ux + z * uz, abs(x * uz - z * ux)))
        if max(value[1] for value in projected) <= max(main['thickness'], wall['thickness']) * 2:
            spans.append((max(0, min(projected[0][0], projected[1][0])),
                          min(length, max(projected[0][0], projected[1][0]))))
    covered = 0
    for start, end in sorted(spans):
        if start > covered + wall['thickness'] * 2:
            return False
        covered = max(covered, end)
    return bool(spans) and covered >= length - wall['thickness'] * 2


def inferred_door_leaf(opening_span, drawings, page):
    """Find the open leaf line anchored at either end of a PDF doorway."""
    a, b = opening_span
    width = math.dist(a, b)
    ux, uy = (b[0] - a[0]) / width, (b[1] - a[1]) / width
    candidates = []
    for drawing in drawings:
        for item in drawing['items']:
            if item[0] != 'l':
                continue
            ends = [[p.x, p.y] for p in (value * page.rotation_matrix for value in item[1:3])]
            length = math.dist(*ends)
            if not 0.65 * width <= length <= 1.15 * width:
                continue
            if abs((ends[1][0] - ends[0][0]) * ux + (ends[1][1] - ends[0][1]) * uy) > 0.12 * length:
                continue
            for hinge, tip in (ends, ends[::-1]):
                edge_distance = min(math.dist(hinge, a), math.dist(hinge, b))
                if edge_distance <= 0.12 * width and abs((tip[0] - a[0]) * uy - (tip[1] - a[1]) * ux) >= 0.6 * width:
                    candidates.append((edge_distance, abs(length - width), {'hinge': hinge, 'span': ends}))
    return min(candidates, key=lambda candidate: (candidate[1], -candidate[0]))[2] if candidates else None


def selected_boundary(trace, scale, page, drawings):
    """Join reviewed straight paths; split intersections and remove dangling overruns."""
    segments = []
    for selection in trace['boundaryPaths']:
        spec = {'path': selection} if isinstance(selection, int) else selection
        items = drawings[spec['path']]['items']
        if 'items' in spec:
            items = [items[i] for i in spec['items']]
        for item in items:
            if item[0] != 'l':
                raise ValueError('Select straight wall paths only; annotate curves separately')
            points = [p * page.rotation_matrix for p in item[1:3]]
            segments.append((tuple((round(p.x, 2), round(p.y, 2)) for p in points),
                             {**spec, 'id': spec.get('id', f"path-{spec['path']}")}))
    for bridge in trace.get('boundaryBridges', []):
        segments.append((tuple(tuple(p) for p in bridge['span']), bridge))

    def cross(a, b):
        return a[0] * b[1] - a[1] * b[0]

    def subtract(a, b):
        return (a[0] - b[0], a[1] - b[1])

    cuts = [{a, b} for (a, b), _ in segments]
    for i, ((a, b), _) in enumerate(segments):
        r = subtract(b, a)
        for j in range(i + 1, len(segments)):
            (c, d), _ = segments[j]
            s = subtract(d, c)
            denominator = cross(r, s)
            if abs(denominator) < 1e-8:
                continue
            t = cross(subtract(c, a), s) / denominator
            u = cross(subtract(c, a), r) / denominator
            if -1e-7 <= t <= 1 + 1e-7 and -1e-7 <= u <= 1 + 1e-7:
                p = (round(a[0] + t * r[0], 2), round(a[1] + t * r[1], 2))
                cuts[i].add(p)
                cuts[j].add(p)
    edges = {}
    for ((a, _), spec), points in zip(segments, cuts):
        ordered = sorted(points, key=lambda p: math.dist(a, p))
        for start, end in zip(ordered, ordered[1:]):
            edges[tuple(sorted((start, end)))] = spec
    total = len(edges)
    while True:
        adjacency = {}
        for a, b in edges:
            adjacency.setdefault(a, []).append(b)
            adjacency.setdefault(b, []).append(a)
        dangling = {p for p, neighbours in adjacency.items() if len(neighbours) == 1}
        if not dangling:
            break
        edges = {edge: spec for edge, spec in edges.items() if not dangling.intersection(edge)}
    if not edges or any(len(v) != 2 for v in adjacency.values()):
        raise ValueError('Selected paths do not form a simple closed loop; review gaps/branches')
    first = min(adjacency)
    loop = [first]
    previous, current = None, first
    while True:
        nxt = next(p for p in adjacency[current] if p != previous)
        if nxt == first:
            break
        loop.append(nxt)
        previous, current = current, nxt
    if len(loop) != len(edges):
        raise ValueError('Multiple loops selected; review the candidate paths')
    axes = trace['axes']
    transformed = [[x * axes[k][0] + y * axes[k][1] for k in ['x', 'z']] for x, y in loop]
    if area(transformed) < 0:
        loop.reverse()
    boundary, used_ids = [], set()
    for start, end in zip(loop, loop[1:] + loop[:1]):
        spec = edges[tuple(sorted((start, end)))]
        wall_id = spec['id']
        if wall_id in used_ids:
            wall_id = f'{wall_id}-{len(boundary)}'
        used_ids.add(wall_id)
        boundary.append({'wallId': wall_id, 'point': list(start),
                         'thicknessPoints': spec.get('thicknessPoints', trace.get('wallThicknessInches', 3) * 0.0254 / scale),
                         **({'heightUnknown': True} if spec.get('heightUnknown') else {}),
                         **({'kind': spec['kind']} if spec.get('kind') in ('interior', 'allocation') else {})})
    print(f'Joined {len(segments)} selected segments into {len(boundary)} edges; pruned {total - len(edges)} overrun pieces')
    return boundary


def inspect(args):
    page = fitz.open(args.pdf)[args.page - 1]
    crop = fitz.Rect(args.crop) if args.crop else page.rect
    paths = []
    for index, drawing in enumerate(page.get_drawings()):
        bounds = drawing['rect'] * page.rotation_matrix
        outside = bounds.x1 < crop.x0 or bounds.x0 > crop.x1 or bounds.y1 < crop.y0 or bounds.y0 > crop.y1
        if outside or max(bounds.width, bounds.height) < args.min_length:
            continue
        items = []
        for item in drawing['items']:
            points = []
            for value in item[1:]:
                if isinstance(value, fitz.Point):
                    points.append(value * page.rotation_matrix)
                elif isinstance(value, fitz.Rect):
                    points.extend(p * page.rotation_matrix for p in [value.tl, value.tr, value.br, value.bl])
                elif isinstance(value, fitz.Quad):
                    points.extend(p * page.rotation_matrix for p in [value.ul, value.ur, value.lr, value.ll])
            items.append({'kind': item[0], 'points': [[round(p.x, 4), round(p.y, 4)] for p in points]})
        paths.append({'index': index, 'strokeWidth': drawing['width'], 'items': items})
    prefix = Path(args.out)
    prefix.parent.mkdir(parents=True, exist_ok=True)
    prefix.with_suffix('.json').write_text(json.dumps({
        'pdf': args.pdf, 'page': args.page, 'rotation': page.rotation,
        'coordinates': 'Displayed PDF points, origin top left, x right, y down',
        'pageSize': list(page.rect), 'text': page.get_text(), 'paths': paths,
    }, indent=2) + '\n')
    page.get_pixmap(matrix=fitz.Matrix(4, 4), clip=crop).save(str(prefix.with_suffix('.png')))
    print(f'{len(paths)} paths; wrote {prefix}.json and .png')


def write_geometry(output, geometry):
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text('// Generated by scripts/plan_geometry.py; edit the reviewed trace instead.\n'
                      'import type { PlanGeometry } from "../room";\n\n'
                      'export const geometry: PlanGeometry = ' + json.dumps(geometry, indent=2) + ';\n')


def convert(args):
    trace = json.loads(Path(args.trace).read_text())
    pdf = Path(trace['pdf'])
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    if digest != trace['sha256']:
        raise ValueError('PDF has changed: review the trace before regenerating')
    page = fitz.open(pdf)[trace['page'] - 1]
    calibration = trace['scale']
    if 'pointsPerFoot' in calibration:
        if calibration['pointsPerFoot'] <= 0 or ('label' in calibration and calibration['label'] not in page.get_text()):
            raise ValueError('Printed scale differs; review the calibration')
        scale = 0.3048 / calibration['pointsPerFoot']
    else:
        a, b = calibration['start'], calibration['end']
        scale = calibration['feet'] * 0.3048 / math.dist(a, b)
    drawings = page.get_drawings()
    if 'boundaryPaths' in trace:
        trace['boundary'] = selected_boundary(trace, scale, page, drawings)
    rectangle = getattr(args, 'rectangle', None)
    if rectangle:
        # Representative outlines use the dominant wall faces, retaining the measured openings.
        x0, y0, x1, y1 = rectangle
        corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        original = trace['boundary']
        trace['boundary'] = []
        for i, p in enumerate(corners):
            axis = 1 - i % 2
            parallel = [wall for wall, other in zip(original, original[1:] + original[:1])
                        if wall['point'][axis] == other['point'][axis]]
            face = min(parallel, key=lambda wall: abs(wall['point'][axis] - p[axis]))
            trace['boundary'].append({**face, 'point': p, 'wallId': f'wall-{i}'})
        for opening in trace['openings']:
            axis = 1 if opening['span'][0][1] == opening['span'][1][1] else 0
            edge = min((0, 2) if axis == 1 else (1, 3),
                       key=lambda i: abs(corners[i][axis] - opening['span'][0][axis]))
            opening['wallId'] = f'wall-{edge}'
            for p in opening['span']:
                p[axis] = corners[edge][axis]
        for fixture in trace['fixtures']:
            a, b = fixture['corners']
            if fixture.get('kind') == 'hvac':
                a[1] = y0
            elif fixture['front'] == 'z-':
                if a[0] - x0 < x1 - b[0]:
                    a[0] = x0
                else:
                    b[0] = x1
    if 'origin' not in trace:
        xs, ys = zip(*(v['point'] for v in trace['boundary']))
        trace['origin'] = [(min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2]
    origin = trace['origin']

    def span(spec):
        if 'spanPath' not in spec:
            return spec['span']
        items = drawings[spec['spanPath']]['items']
        if len(items) != 1 or items[0][0] != 'l':
            raise ValueError('spanPath must select a single straight vector segment')
        return [[p.x, p.y] for p in (v * page.rotation_matrix for v in items[0][1:3])]

    def point(p):
        # Explicit basis vectors support rotation/reflection without room-specific code.
        dx, dy = p[0] - origin[0], p[1] - origin[1]
        return {axis: round((dx * trace['axes'][axis][0] + dy * trace['axes'][axis][1]) * scale, 6) for axis in ['x', 'z']}

    vertices = [point(v['point']) for v in trace['boundary']]
    polygon = [[p['x'], p['z']] for p in vertices]
    if area(polygon) <= 0:
        raise ValueError('Boundary must have positive signed area in model x/z coordinates')
    validate_floor(polygon, trace['roomLabel'])
    walls = []
    for i, v in enumerate(trace['boundary']):
        walls.append({'id': v['wallId'], 'start': vertices[i], 'end': vertices[(i + 1) % len(vertices)],
                      'thickness': round(v.get('thicknessPoints', trace.get('wallThicknessInches', 3) * 0.0254 / scale) * scale, 6),
                      **({'height': None} if v.get('heightUnknown') else {}),
                      **({'kind': v['kind']} if v.get('kind') in ('interior', 'allocation') else {})})
    interior_walls = [{'id': wall['id'], 'start': point(wall['span'][0]), 'end': point(wall['span'][1]),
                       'thickness': round(wall['thicknessPoints'] * scale, 6) if 'thicknessPoints' in wall else 5 * 0.0254,
                       'kind': wall.get('kind', 'interior')} for wall in trace.get('interiorWalls', [])]
    def convert_fixture(f):
        lo, hi = point(f['corners'][0]), point(f['corners'][1])
        return {'id': f['id'], 'name': f['name'], **({'kind': f['kind']} if 'kind' in f else {}),
                **({'front': f['front']} if 'front' in f else {}),
                'x': round((lo['x'] + hi['x']) / 2, 6), 'z': round((lo['z'] + hi['z']) / 2, 6),
                'width': round(abs(hi['x'] - lo['x']), 6), 'depth': round(abs(hi['z'] - lo['z']), 6)}

    fixtures = [convert_fixture(f) for f in trace.get('fixtures', [])]
    attached = []
    for space in trace.get('attachedSpaces', []):
        boundary = space['boundary']
        vertices = [point(v['point']) for v in boundary]
        space_polygon = [[p['x'], p['z']] for p in vertices]
        if area(space_polygon) <= 0:
            raise ValueError(f"Attached space {space['roomNumber']} boundary must have positive area")
        validate_floor(space_polygon, space['roomNumber'])
        space_walls = [{'id': v['wallId'], 'start': vertices[i], 'end': vertices[(i + 1) % len(vertices)],
                        'thickness': round(v.get('thicknessPoints', trace.get('wallThicknessInches', 3) * 0.0254 / scale) * scale, 6),
                        **({'kind': v['kind']} if 'kind' in v else {}),
                        **({'render': False} if v.get('render') is False else {})}
                       for i, v in enumerate(boundary)]
        for wall in space_walls:
            if covered_by_main_wall(wall, walls):
                wall['render'] = False
        result = {'roomNumber': space['roomNumber'], 'kind': space['kind'], 'notes': space.get('boundaryNotes', ''), 'walls': space_walls,
                  'fixtures': [convert_fixture(f) for f in space.get('fixtures', [])],
                  'tracedSquareFeet': round(area(space_polygon) / 0.3048 ** 2, 4)}
        if 'reportedArea' in space:
            result['reportedArea'] = space['reportedArea']
        attached.append(result)
    by_id = {w['id']: w for w in [wall for space in attached for wall in space['walls']] + interior_walls + walls}
    openings = []
    for o in trace['openings']:
        wall = by_id[o['wallId']]
        start, end = wall['start'], wall['end']
        length = math.hypot(end['x'] - start['x'], end['z'] - start['z'])

        def along(p):
            p = point(p)
            return ((p['x'] - start['x']) * (end['x'] - start['x']) + (p['z'] - start['z']) * (end['z'] - start['z'])) / length

        offsets = sorted(along(p) for p in span(o))
        if not (-1e-5 <= offsets[0] < offsets[1] <= length + 1e-5):
            raise ValueError(f"Opening {o['id']} falls outside its wall")
        opening = {'id': o['id'], 'kind': o['kind'], 'wallId': o['wallId'],
                   'offset': round(sum(offsets) / 2, 6), 'width': round(offsets[1] - offsets[0], 6),
                   'bottom': o['bottomInches'] * 0.0254, 'height': o['heightInches'] * 0.0254}
        leaf = o.get('leaf') or (inferred_door_leaf(span(o), drawings, page) if o['kind'] == 'door' and not o.get('swingUnknown') else None)
        if o['kind'] == 'door' and not leaf and not o.get('swingUnknown'):
            raise ValueError(f"Door {o['id']} has no identifiable PDF leaf; record its hinge and span in the trace")
        if leaf:
            leaf_span = span(leaf)
            hinge = point(leaf['hinge'])
            tip = point(max(leaf_span, key=lambda p: math.dist(p, leaf['hinge'])))
            swing = (tip['x'] - hinge['x']) * -(end['z'] - start['z']) / length + (tip['z'] - hinge['z']) * (end['x'] - start['x']) / length
            opening['doorLeaf'] = {'width': round(math.dist(*leaf_span) * scale, 6),
                                   'hingeOffset': round(along(leaf['hinge']), 6),
                                   'extendsTowardStart': along(leaf['hinge']) > sum(offsets) / 2,
                                   'openAngleDegrees': 90 if swing > 0 else -90}
        if o.get('closetDoor'):
            opening['closetDoor'] = True
        if o.get('swingUnknown'):
            opening['swingUnknown'] = True
        if leaf and trace.get('preserveOpenings'):
            forward = ((tip['x'] - hinge['x']) * (end['x'] - start['x']) + (tip['z'] - hinge['z']) * (end['z'] - start['z'])) / length
            direction = -1 if opening['doorLeaf']['extendsTowardStart'] else 1
            opening['doorLeaf']['openAngleDegrees'] = round(math.degrees(math.atan2(swing, forward * direction)), 2)
        if 'innerSpan' in o:
            opening['innerWidth'] = round(math.dist(*o['innerSpan']) * scale, 6)
        openings.append(opening if trace.get('preserveOpenings') else centered_opening(opening, wall))
    # Area comparison is a report only. It never changes coordinates or calibration.
    sqft = area(polygon) / 0.3048 ** 2
    envelope = (max(p[0] for p in polygon) - min(p[0] for p in polygon)) * (max(p[1] for p in polygon) - min(p[1] for p in polygon)) / 0.3048 ** 2
    report = {'tracedSquareFeet': round(sqft, 4), 'envelopeSquareFeet': round(envelope, 4)}
    if 'reportedArea' in trace:
        reported = trace['reportedArea']['squareFeet']
        report.update({'reportedSquareFeet': reported, 'differenceSquareFeet': round(sqft - reported, 4),
                       'differencePercent': round((sqft - reported) / reported * 100, 4)})
    geometry = {'walls': walls, 'openings': openings, 'fixtures': fixtures, 'areaCheck': report.copy(),
                'pdfSha256': digest, 'metersPerPoint': scale}
    if trace.get('floorOutline'):
        outline = [point(p) for p in trace['floorOutline']]
        polygon = [[p['x'], p['z']] for p in outline]
        validate_floor(polygon, trace['roomLabel'] + ' slab')
        if area(polygon) <= 0:
            raise ValueError('Floor outline must have positive winding')
        geometry['floorOutline'] = outline
    if interior_walls:
        geometry['interiorWalls'] = interior_walls
    if attached:
        geometry['attachedSpaces'] = attached
        report['attachedSpaces'] = [{'room': space['roomNumber'], 'tracedSquareFeet': space['tracedSquareFeet'],
                                     'reportedSquareFeet': space['reportedArea']['squareFeet'] if 'reportedArea' in space else None}
                                    for space in attached]
    if 'reportedArea' in trace:
        geometry['reportedArea'] = trace['reportedArea']
    if args.out:
        write_geometry(args.out, geometry)
    if args.preview:
        source_edges = {}
        for v, nxt in zip(trace['boundary'], trace['boundary'][1:] + trace['boundary'][:1]):
            source_edges[v['wallId']] = (v['point'], nxt['point'])
            page.draw_line(fitz.Point(v['point']) * page.derotation_matrix,
                           fitz.Point(nxt['point']) * page.derotation_matrix,
                           color=(0.5, 0.5, 0.5) if v.get('kind') == 'allocation' else (0, 0.6, 0.25),
                           dashes='[2 2]' if v.get('kind') == 'allocation' else None, width=0.25)
        source_edges.update({wall['id']: wall['span'] for wall in trace.get('interiorWalls', [])})
        for space in trace.get('attachedSpaces', []):
            boundary = space['boundary']
            for v, nxt in zip(boundary, boundary[1:] + boundary[:1]):
                source_edges.setdefault(v['wallId'], (v['point'], nxt['point']))
                page.draw_line(*(fitz.Point(p) * page.derotation_matrix for p in (v['point'], nxt['point'])),
                               color=(0.55, 0.2, 0.75), width=0.4)
        for opening in openings:
            a, b = source_edges[opening['wallId']]
            length = math.dist(a, b) * scale
            points = [fitz.Point([a[i] + (b[i] - a[i]) * offset / length for i in (0, 1)])
                      for offset in (opening['offset'] - opening['width'] / 2, opening['offset'] + opening['width'] / 2)]
            page.draw_line(*(p * page.derotation_matrix for p in points),
                           color=(0.9, 0.4, 0) if opening['kind'] == 'door' else (0, 0.35, 0.95), width=0.5)
        Path(args.preview).parent.mkdir(parents=True, exist_ok=True)
        page.get_pixmap(matrix=fitz.Matrix(8, 8), clip=fitz.Rect(trace['crop'])).save(args.preview)
    print(json.dumps(report, indent=2))
    if args.out:
        print(f'Wrote {args.out}')
    return geometry


def compare(args):
    group = json.loads(Path(args.group).read_text())
    trace = json.loads(Path(group['referenceTrace']).read_text())
    interrupted = {o['wallId'] for o in trace['openings']}
    segments_by_pdf = {}
    for member in group['members']:
        key = (member['pdf'], member['page'])
        if key not in segments_by_pdf:
            page = fitz.open(key[0])[key[1] - 1]
            segments = set()
            for drawing in page.get_drawings():
                for item in drawing['items']:
                    if item[0] == 'l':
                        points = [p * page.rotation_matrix for p in item[1:3]]
                        segments.add(tuple(sorted((round(p.x, 2), round(p.y, 2)) for p in points)))
            segments_by_pdf[key] = segments
        dx, dy = member['translationPdfPoints']
        points = [(round(v['point'][0] + dx, 2), round(v['point'][1] + dy, 2)) for v in trace['boundary']]
        checks = [tuple(sorted((points[i], points[(i + 1) % len(points)]))) in segments_by_pdf[key]
                  for i, v in enumerate(trace['boundary']) if v['wallId'] not in interrupted]
        print(f"{member['room']}: {sum(checks)}/{len(checks)} uninterrupted boundary segments match")
        if not all(checks):
            raise ValueError('Drawing differs: review this candidate before sharing a footprint')
    print('Footprint evidence only; review openings, scale calibration, room labels, and occupancy separately.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    i = sub.add_parser('inspect', help='Export visible vector coordinates and a reference crop; no room recognition')
    i.add_argument('pdf')
    i.add_argument('--page', type=int, default=1)
    i.add_argument('--crop', nargs=4, type=float)
    i.add_argument('--min-length', type=float, default=2)
    i.add_argument('--out', required=True)
    i.set_defaults(run=inspect)
    c = sub.add_parser('convert', help='Convert a reviewed trace to metric TypeScript data; no automatic tracing')
    c.add_argument('trace')
    c.add_argument('--out', required=True)
    c.add_argument('--preview', help='PNG showing the selected boundary over the source drawing')
    c.set_defaults(run=convert)
    g = sub.add_parser('compare', help='Check a manually selected group against translated reference boundary segments')
    g.add_argument('group')
    g.set_defaults(run=compare)
    args = parser.parse_args()
    args.run(args)
