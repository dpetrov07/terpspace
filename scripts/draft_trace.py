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


def entry_closets(trace, horizontal, vertical):
    """Recover entry-side closet pockets omitted by a CAD enclosure loop."""
    door = next((opening for opening in trace['openings'] if opening['kind'] == 'door'), None)
    if not door:
        return
    points = [item['point'] for item in trace['boundary']]
    left, top = min(p[0] for p in points), min(p[1] for p in points)
    right, bottom = max(p[0] for p in points), max(p[1] for p in points)
    vertical_entry = abs(door['span'][0][0] - door['span'][1][0]) < 0.1
    entry = door['span'][0][0 if vertical_entry else 1]
    outer = (left, right) if vertical_entry else (top, bottom)
    if min(abs(entry - side) for side in outer) > 0.2:
        return
    low, high = (top, bottom) if vertical_entry else (left, right)
    door_low, door_high = sorted(point[1 if vertical_entry else 0] for point in door['span'])
    lines = vertical if vertical_entry else horizontal
    pockets = {}
    for coordinate, spans in lines.items():
        inward = (coordinate - entry) * (1 if abs(entry - outer[0]) < 0.2 else -1)
        if not 6 <= inward <= 14:
            continue
        for start, end in spans:
            length = end - start
            if not 3 <= length <= 12:
                continue
            side = ('low' if low - 3 <= start <= low + 0.25 and 3 <= end - low <= 12 and end < door_low - 1
                    else 'high' if high - 0.25 <= end <= high + 3 and 3 <= high - start <= 12 and start > door_high + 1 else None)
            if side and (side not in pockets or inward < pockets[side][0]):
                pockets[side] = (inward, coordinate, start, end)
    if not pockets:
        return
    original_area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))) / 2
    envelope = (right - left) * (bottom - top)
    points_per_foot = trace['scale']['pointsPerFoot']
    if len(points) > 10 or (envelope - original_area) / points_per_foot ** 2 > 10:
        return
    rectangle = [[left, bottom], [left, top], [right, top], [right, bottom]]
    trace['boundary'] = [{'wallId': f'wall-{index + 1}', 'point': point} for index, point in enumerate(rectangle)]
    for opening in trace['openings']:
        a, b = opening['span']
        if abs(a[0] - b[0]) < 0.1:
            opening['wallId'] = 'wall-1' if abs(a[0] - left) < 0.25 else 'wall-3'
        else:
            opening['wallId'] = 'wall-2' if abs(a[1] - top) < 0.25 else 'wall-4'
    for side, (_, coordinate, start, end) in sorted(pockets.items()):
        corner = low if side == 'low' else high
        extent = end if side == 'low' else start
        start, end = (max(start, low), min(end, high))
        if vertical_entry:
            corners = [[entry, corner], [coordinate, extent]]
            partition = [[coordinate, start], [coordinate, end]]
            front = 'z+' if side == 'low' else 'z-'
        else:
            corners = [[corner, entry], [extent, coordinate]]
            partition = [[start, coordinate], [end, coordinate]]
            front = 'x+' if side == 'low' else 'x-'
        number = len(trace['fixtures']) + 1
        trace['fixtures'].append({'id': f'closet-{number}', 'name': 'Apparent wardrobe', 'corners': corners, 'front': front})
        trace.setdefault('interiorWalls', []).append({'id': f'closet-partition-{number}', 'span': partition})
    trace['boundaryNotes'] = 'Entry-side closet pockets restored inside the continuous PDF room envelope; rack footprints and partitions follow nearby plan lines. ' + trace['boundaryNotes']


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
    if config.get('inferEntryClosets'):
        entry_closets(trace, horizontal, vertical)
    return trace


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config')
    parser.add_argument('room')
    parser.add_argument('--out')
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    config_path = Path(args.config)
    from building_config import load
    config = load(config_path)
    ledger = json.loads(Path(config.get('ledger', config_path.parent / 'generated/space-ledger.json')).read_text())
    matches = [(floor, space) for floor in ledger['floors'] for space in floor['spaces'] if space['room'] == args.room and space['boundary']]
    if len(matches) != 1:
        parser.error(f'{args.room}: expected one closed labeled enclosure; found {len(matches)}')
    floor, space = matches[0]
    page = pymupdf.open(floor['pdf'])[floor['page'] - 1]
    trace = draft(config, floor, space, page)
    destination = Path(args.out) if args.out else config_path.parent / 'generated/drafts' / f"{config['buildingId']}-{args.room}.json"
    if destination.exists() and not args.force:
        parser.error(f'{destination} exists; edit it directly or pass --force to replace this draft')
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(trace, indent=2) + '\n')
    print(f'{args.room}: {len(trace["boundary"])} boundary vertices, {sum(o["kind"] == "door" for o in trace["openings"])} door leads, '
          f'{sum(o["kind"] == "window" for o in trace["openings"])} window leads -> {destination}')


if __name__ == '__main__':
    main()
