#!/usr/bin/env python3
"""Compare generated Pyon-Chen footprints without changing source coordinates."""
import json
import math
from collections import defaultdict
from pathlib import Path


def geometry(room):
    catalog = json.loads(Path('public/room-data/pyon-chen.json').read_text())
    entry = next(item for item in catalog['rooms'] if item['number'] == room)
    return {**catalog['families'][entry['family']], 'openings': entry['openings']}

def points(data, turn=0, mirror=False):
    def move(point):
        x, z = point['x'], point['z']
        if mirror:
            x = -x
        for _ in range(turn):
            x, z = -z, x
        return x, z
    vertices = [move(wall['start']) for wall in data['walls']]
    left = min(x for x, _ in vertices)
    top = min(z for _, z in vertices)
    def relative(point):
        x, z = move(point)
        return round(x - left, 6), round(z - top, 6)
    openings = []
    for opening in data['openings']:
        wall = next(wall for wall in data['walls'] if wall['id'] == opening['wallId'])
        length = math.dist(tuple(wall['start'].values()), tuple(wall['end'].values()))
        center = {axis: wall['start'][axis] + (wall['end'][axis] - wall['start'][axis]) * opening['offset'] / length for axis in ('x', 'z')}
        openings.append((opening['kind'], *relative(center), round(opening['width'], 6)))
    fixtures = [(round(fixture['depth' if turn % 2 else 'width'], 6), round(fixture['width' if turn % 2 else 'depth'], 6),
                 *relative(fixture)) for fixture in data['fixtures']]
    edges = tuple(sorted(tuple(sorted((relative(wall['start']), relative(wall['end'])))) for wall in data['walls']))
    return edges, tuple(sorted(openings)), tuple(sorted(fixtures))


def signature(data):
    return min(points(data, turn, mirror) for turn in range(4) for mirror in (False, True))


def difference(a, b):
    if len(a['walls']) != len(b['walls']):
        return math.inf
    reference = [vertex for edge in points(a)[0] for vertex in edge]
    return min(max(min(math.dist(vertex, target) for edge in points(b, turn, mirror)[0] for target in edge) for vertex in reference)
               for turn in range(4) for mirror in (False, True))


def area(data):
    return abs(sum(w['start']['x'] * w['end']['z'] - w['end']['x'] * w['start']['z'] for w in data['walls'])) / (2 * 0.3048 ** 2)


def lengths(data):
    return sorted(math.dist(tuple(w['start'].values()), tuple(w['end'].values())) for w in data['walls'])


def main():
    inventory = json.loads(Path('floor_plans/pyonchen/room_inventory.json').read_text())['rooms']
    entries = [entry for entry in inventory if entry['roomUse']['status'] == 'likely-bedroom' and entry.get('geometryReviewedAt')]
    data = {entry['room']: geometry(entry['room']) for entry in entries}
    exact = defaultdict(list)
    for room, model in data.items():
        exact[signature(model)].append(room)
    families = [members for members in exact.values() if len(members) > 1]
    pairs = []
    for i, entry in enumerate(entries):
        for other in entries[i + 1:]:
            a, b = entry['room'], other['room']
            if signature(data[a]) == signature(data[b]):
                continue
            if a[0] != b[0] and a[1:] != b[1:]:
                continue
            if a[0] == b[0] and (not a.isdigit() or not b.isdigit() or abs(int(a) - int(b)) > 4):
                continue
            if len(data[a]['fixtures']) != len(data[b]['fixtures']) or len(data[a]['openings']) != len(data[b]['openings']):
                continue
            distance = difference(data[a], data[b])
            reported = [data[room].get('reportedArea', {}).get('squareFeet') for room in (a, b)]
            if (a[1:] == b[1:] and distance < 0.08) or (reported[0] == reported[1] and distance < 0.02):
                pairs.append({'rooms': [a, b], 'wallDifferenceMm': round(distance * 1000, 1),
                              'maxWallLengthDifferenceMm': round(max(abs(x - y) for x, y in zip(lengths(data[a]), lengths(data[b]))) * 1000, 1),
                              'areaDifferenceSqFt': round(abs(area(data[a]) - area(data[b])), 3),
                              'reportedAreasSqFt': reported})
    pairs.sort(key=lambda pair: (-pair['areaDifferenceSqFt'], pair['rooms']))
    by_suffix = defaultdict(list)
    for room in data:
        by_suffix[room[1:]].append(room)
    suffix_differences = []
    for members in by_suffix.values():
        if len(members) < 2:
            continue
        areas = [area(data[room]) for room in members]
        spread = max(areas) - min(areas)
        if spread > 0.01:
            suffix_differences.append({'rooms': members, 'areaSpreadSqFt': round(spread, 3)})
    print(json.dumps({'rooms': len(data), 'exactFamilies': sorted(families, key=lambda group: (-len(group), group)),
                      'nearPairs': pairs, 'sameSuffixDifferences': suffix_differences}, indent=2))


if __name__ == '__main__':
    main()
