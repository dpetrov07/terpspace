#!/usr/bin/env python3
"""Inspect PDF vectors or convert a manually reviewed trace into room geometry."""
import argparse
import hashlib
import json
from pathlib import Path
import math

import pymupdf as fitz


def area(points):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) / 2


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


def convert(args):
    trace = json.loads(Path(args.trace).read_text())
    pdf = Path(trace['pdf'])
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    if digest != trace['sha256']:
        raise ValueError('PDF has changed: review the trace before regenerating')
    a, b = trace['scale']['start'], trace['scale']['end']
    scale = trace['scale']['feet'] * 0.3048 / math.dist(a, b)
    origin = trace['origin']

    def point(p):
        # Explicit basis vectors support rotation/reflection without room-specific code.
        dx, dy = p[0] - origin[0], p[1] - origin[1]
        return {axis: round((dx * trace['axes'][axis][0] + dy * trace['axes'][axis][1]) * scale, 6) for axis in ['x', 'z']}

    vertices = [point(v['point']) for v in trace['boundary']]
    polygon = [[p['x'], p['z']] for p in vertices]
    if area(polygon) <= 0:
        raise ValueError('Boundary must have positive signed area in model x/z coordinates')
    walls = []
    for i, v in enumerate(trace['boundary']):
        walls.append({'id': v['wallId'], 'start': vertices[i], 'end': vertices[(i + 1) % len(vertices)],
                      'thickness': round(v['thicknessPoints'] * scale, 6),
                      **({'height': None} if v.get('heightUnknown') else {})})
    by_id = {w['id']: w for w in walls}
    openings = []
    for o in trace['openings']:
        wall = by_id[o['wallId']]
        start, end = wall['start'], wall['end']
        length = math.hypot(end['x'] - start['x'], end['z'] - start['z'])

        def along(p):
            p = point(p)
            return ((p['x'] - start['x']) * (end['x'] - start['x']) + (p['z'] - start['z']) * (end['z'] - start['z'])) / length

        offsets = sorted(along(p) for p in o['span'])
        if not (0 <= offsets[0] < offsets[1] <= length + 1e-5):
            raise ValueError(f"Opening {o['id']} falls outside its wall")
        opening = {'id': o['id'], 'kind': o['kind'], 'wallId': o['wallId'],
                   'offset': round(sum(offsets) / 2, 6), 'width': round(offsets[1] - offsets[0], 6),
                   'bottom': o['bottomInches'] * 0.0254, 'height': o['heightInches'] * 0.0254}
        if 'leaf' in o:
            leaf = o['leaf']
            opening['doorLeaf'] = {'width': round(math.dist(*leaf['span']) * scale, 6),
                                   'hingeOffset': round(along(leaf['hinge']), 6),
                                   'extendsTowardStart': leaf['extendsTowardStart'], 'openAngleDegrees': 90}
        if 'innerSpan' in o:
            opening['innerWidth'] = round(math.dist(*o['innerSpan']) * scale, 6)
        openings.append(opening)
    fixtures = []
    for f in trace.get('fixtures', []):
        lo, hi = point(f['corners'][0]), point(f['corners'][1])
        fixtures.append({'id': f['id'], 'name': f['name'], 'x': round((lo['x'] + hi['x']) / 2, 6),
                         'z': round((lo['z'] + hi['z']) / 2, 6), 'width': round(abs(hi['x'] - lo['x']), 6),
                         'depth': round(abs(hi['z'] - lo['z']), 6)})
    # Area comparison is a report only. It never changes coordinates or calibration.
    sqft = area(polygon) / 0.3048 ** 2
    envelope = (max(p[0] for p in polygon) - min(p[0] for p in polygon)) * (max(p[1] for p in polygon) - min(p[1] for p in polygon)) / 0.3048 ** 2
    report = {'tracedSquareFeet': round(sqft, 4), 'envelopeSquareFeet': round(envelope, 4)}
    if 'reportedArea' in trace:
        reported = trace['reportedArea']['squareFeet']
        report.update({'reportedSquareFeet': reported, 'differenceSquareFeet': round(sqft - reported, 4),
                       'differencePercent': round((sqft - reported) / reported * 100, 4)})
    geometry = {'walls': walls, 'openings': openings, 'fixtures': fixtures, 'areaCheck': report,
                'pdfSha256': digest, 'metersPerPoint': scale}
    if 'reportedArea' in trace:
        geometry['reportedArea'] = trace['reportedArea']
    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text('// Generated by scripts/plan_geometry.py; edit the reviewed trace instead.\n'
                      'import type { PlanGeometry } from "../room";\n\n'
                      'export const geometry: PlanGeometry = ' + json.dumps(geometry, indent=2) + ';\n')
    if args.preview:
        page = fitz.open(pdf)[trace['page'] - 1]
        for v, nxt in zip(trace['boundary'], trace['boundary'][1:] + trace['boundary'][:1]):
            page.draw_line(fitz.Point(v['point']) * page.derotation_matrix,
                           fitz.Point(nxt['point']) * page.derotation_matrix, color=(0, 0.6, 0.25), width=0.25)
        Path(args.preview).parent.mkdir(parents=True, exist_ok=True)
        page.get_pixmap(matrix=fitz.Matrix(8, 8), clip=fitz.Rect(trace['crop'])).save(args.preview)
    print(json.dumps(report, indent=2))
    print(f'Wrote {output}')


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
