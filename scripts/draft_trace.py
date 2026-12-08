#!/usr/bin/env python3
"""Create a source-backed room trace draft from a closed discovery enclosure."""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path

import pymupdf

from plan_geometry import inferred_door_leaf
from space_discovery import drawing_lines


def clean(points):
    result = []
    for point in points:
        point = [round(value, 2) for value in point]
        if not result or math.dist(point, result[-1]) > 0.01:
            result.append(point)
    if math.dist(result[0], result[-1]) <= 0.01:
        result.pop()
    changed = True
    while changed:
        changed = False
        for index, point in enumerate(result):
            before, after = result[index - 1], result[(index + 1) % len(result)]
            cross = (point[0] - before[0]) * (after[1] - point[1]) - (point[1] - before[1]) * (after[0] - point[0])
            if abs(cross) < 0.001 and len(result) > 4:
                result.pop(index)
                changed = True
                break
    return result


def gaps(start, end, horizontal, vertical, minimum=6, maximum=20):
    axis = 0 if abs(end[0] - start[0]) > abs(end[1] - start[1]) else 1
    coordinate = start[1 - axis]
    lines = horizontal if axis == 0 else vertical
    intervals = [span for key, values in lines.items() if abs(key - coordinate) <= 0.03 for span in values]
    low, high = sorted((start[axis], end[axis]))
    clipped = sorted((max(low, a), min(high, b)) for a, b in intervals if b > low and a < high)
    covered = low
    result = []
    for a, b in clipped:
        if minimum <= a - covered <= maximum:
            result.append([[covered, coordinate], [a, coordinate]] if axis == 0 else [[coordinate, covered], [coordinate, a]])
        covered = max(covered, b)
    if minimum <= high - covered <= maximum:
        result.append([[covered, coordinate], [high, coordinate]] if axis == 0 else [[coordinate, covered], [coordinate, high]])
    return result


def draft(config, floor, space, page, horizontal=None, vertical=None, drawings=None):
    pdf = Path(floor['pdf'])
    text = page.get_text()
    scale = re.search(r'SCALE:\s*([\d.]+)"\s*=\s*([\d.]+)\x27', text)
    if not scale:
        raise ValueError(f'{pdf}: no printed scale found')
    boundary = clean(space['boundary'])
    if horizontal is None or vertical is None:
        horizontal, vertical = drawing_lines(page, 3)
    if drawings is None:
        drawings = page.get_drawings()
    openings = []
    for index, (start, end) in enumerate(zip(boundary, boundary[1:] + boundary[:1])):
        for span in gaps(start, end, horizontal, vertical):
            leaf = inferred_door_leaf(span, drawings, page)
            kind = 'door' if leaf else 'window'
            count = sum(opening['kind'] == kind for opening in openings)
            openings.append({'id': kind if not count else f'{kind}-{count + 1}', 'kind': kind,
                             'wallId': f'wall-{index + 1}', 'span': span,
                             'bottomInches': 0 if leaf else 34, 'heightInches': 80 if leaf else 48,
                             **({'leaf': leaf} if leaf else {})})
    x0, y0, x1, y1 = space['bounds']
    facilities = json.loads(Path(config['facilities']).read_text())
    record = facilities['rooms'].get(space['room'])
    trace = {'pdf': str(pdf), 'sha256': hashlib.sha256(pdf.read_bytes()).hexdigest(), 'page': floor['page'],
             'drawing': re.search(r'DRAWING:\s*([^\s]+)', text).group(1),
             'coordinateSystem': 'Displayed PDF points; top-left origin; x right, y down.',
             'scale': {'pointsPerFoot': 72 * float(scale.group(1)) / float(scale.group(2)), 'label': scale.group(0)},
             'axes': {'x': [1, 0], 'z': [0, 1]}, 'wallThicknessInches': 3,
             'roomLabel': space['room'], 'description': 'Automatically generated likely bedroom; source details need review',
             'crop': [x0 - 12, y0 - 12, x1 + 12, y1 + 12],
             'boundary': [{'wallId': f'wall-{index + 1}', 'point': point} for index, point in enumerate(boundary)],
             'openings': openings, 'fixtures': [],
             'boundaryNotes': 'CAD enclosure proposal; usable faces, closet features, and room use need manual review.',
             'limitations': 'Floor face and openings are automated estimates. Heights and wall thickness are visualization placeholders.'}
    if record:
        trace['reportedArea'] = {'squareFeet': record['squareFeet'], 'provenance': facilities['source'],
                                 'reference': config['facilities'], 'areaBasis': facilities['areaBasis']}
    return trace


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config')
    parser.add_argument('room')
    parser.add_argument('--out')
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    config_path = Path(args.config)
    config = json.loads(config_path.read_text())
    ledger = json.loads(Path(config.get('ledger', str(config_path.with_name('space-ledger.json')))).read_text())
    matches = [(floor, space) for floor in ledger['floors'] for space in floor['spaces'] if space['room'] == args.room and space['boundary']]
    if len(matches) != 1:
        parser.error(f'{args.room}: expected one closed labeled enclosure; found {len(matches)}')
    floor, space = matches[0]
    page = pymupdf.open(floor['pdf'])[floor['page'] - 1]
    trace = draft(config, floor, space, page)
    destination = Path(args.out) if args.out else config_path.parent / 'drafts' / f"{config['buildingId']}-{args.room}.json"
    if destination.exists() and not args.force:
        parser.error(f'{destination} exists; edit it directly or pass --force to replace this draft')
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(trace, indent=2) + '\n')
    print(f'{args.room}: {len(trace["boundary"])} boundary vertices, {sum(o["kind"] == "door" for o in trace["openings"])} door leads, '
          f'{sum(o["kind"] == "window" for o in trace["openings"])} window leads -> {destination}')


if __name__ == '__main__':
    main()
