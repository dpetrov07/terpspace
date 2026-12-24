#!/usr/bin/env python3
"""Find plan enclosures and reconcile their labels with a building's room list.

This is a discovery queue, not an automatic bedroom or finished-wall trace.
"""
import argparse
import csv
import hashlib
import json
import math
from collections import defaultdict
from pathlib import Path

import pymupdf
from vector_labels import templates, vector_labels


def facilities(path):
    if not path:
        return {}
    path = Path(path)
    if path.suffix == '.csv':
        with path.open(newline='') as stream:
            return {row['room']: float(row['squareFeet']) for row in csv.DictReader(stream)}
    data = json.loads(path.read_text())
    if 'rooms' in data:
        return {room: record['squareFeet'] for room, record in data['rooms'].items()}
    return data.get('squareFeetByRoom', data)


def drawing_lines(page, minimum_length=8, maximum_stroke=0.1):
    """Long, thin, axis-aligned CAD strokes; glyphs and fixtures are mostly shorter."""
    horizontal, vertical = defaultdict(list), defaultdict(list)
    for drawing in page.get_drawings():
        if drawing['width'] is None or drawing['width'] > maximum_stroke:
            continue
        for item in drawing['items']:
            if item[0] != 'l':
                continue
            a, b = (point * page.rotation_matrix for point in item[1:3])
            if math.dist((a.x, a.y), (b.x, b.y)) < minimum_length:
                continue
            if abs(a.y - b.y) < 0.03:
                horizontal[round((a.y + b.y) / 2, 2)].append((round(min(a.x, b.x), 2), round(max(a.x, b.x), 2)))
            elif abs(a.x - b.x) < 0.03:
                vertical[round((a.x + b.x) / 2, 2)].append((round(min(a.y, b.y), 2), round(max(a.y, b.y), 2)))
    return horizontal, vertical


def bridge_gaps(graph, maximum_gap):
    """Close likely door/window breaks for discovery only; never use these as walls."""
    candidates = []
    for axis in (0, 1):
        by_line = defaultdict(list)
        for point, neighbors in graph.items():
            aligned = [neighbor[axis] for neighbor in neighbors if neighbor[1 - axis] == point[1 - axis]]
            if aligned and (all(value < point[axis] for value in aligned) or all(value > point[axis] for value in aligned)):
                by_line[point[1 - axis]].append(point)
        for points in by_line.values():
            points.sort(key=lambda point: point[axis])
            for left, right in zip(points, points[1:]):
                distance = right[axis] - left[axis]
                if not 0 < distance <= maximum_gap:
                    continue
                if (any(neighbor[1 - axis] == left[1 - axis] and neighbor[axis] < left[axis] for neighbor in graph[left]) and
                        any(neighbor[1 - axis] == right[1 - axis] and neighbor[axis] > right[axis] for neighbor in graph[right])):
                    candidates.append((distance, left, right))
    used = set()
    for _, a, b in sorted(candidates):
        if a not in used and b not in used:
            graph[a].add(b); graph[b].add(a)
            used.update((a, b))


def plan_faces(page, minimum_length=3, minimum_area=120, maximum_gap=18, maximum_area=15000, maximum_stroke=0.1):
    """Polygonize orthogonal linework. Open or angled spaces remain review items."""
    horizontal, vertical = drawing_lines(page, minimum_length, maximum_stroke)
    graph = defaultdict(set)
    for y, intervals in horizontal.items():
        cuts = set(value for span in intervals for value in span)
        cuts.update(x for x, spans in vertical.items() if any(left <= x <= right for left, right in intervals)
                    and any(top <= y <= bottom for top, bottom in spans))
        ordered = sorted(cuts)
        for left, right in zip(ordered, ordered[1:]):
            if any(start <= left and right <= end for start, end in intervals):
                a, b = (left, y), (right, y)
                graph[a].add(b); graph[b].add(a)
    for x, intervals in vertical.items():
        cuts = set(value for span in intervals for value in span)
        cuts.update(y for y, spans in horizontal.items() if any(top <= y <= bottom for top, bottom in intervals)
                    and any(left <= x <= right for left, right in spans))
        ordered = sorted(cuts)
        for top, bottom in zip(ordered, ordered[1:]):
            if any(start <= top and bottom <= end for start, end in intervals):
                a, b = (x, top), (x, bottom)
                graph[a].add(b); graph[b].add(a)
    bridge_gaps(graph, maximum_gap)
    ordered_neighbors = {point: sorted(neighbors, key=lambda neighbor: math.atan2(neighbor[1] - point[1], neighbor[0] - point[0]))
                         for point, neighbors in graph.items()}
    visited, faces = set(), []
    for start, neighbors in ordered_neighbors.items():
        for neighbor in neighbors:
            if (start, neighbor) in visited:
                continue
            edge, polygon = (start, neighbor), []
            while edge not in visited:
                visited.add(edge)
                a, b = edge
                polygon.append(a)
                around = ordered_neighbors[b]
                edge = (b, around[(around.index(a) - 1) % len(around)])
            if edge != (start, neighbor) or len(polygon) < 4:
                continue
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(polygon, polygon[1:] + polygon[:1])) / 2
            if not minimum_area <= area <= maximum_area:
                continue
            xs, ys = zip(*polygon)
            bounds = [min(xs), min(ys), max(xs), max(ys)]
            if min(bounds[2] - bounds[0], bounds[3] - bounds[1]) < minimum_length:
                continue
            simplified = [point for index, point in enumerate(polygon) if
                          (point[0] - polygon[index - 1][0]) * (polygon[(index + 1) % len(polygon)][1] - point[1]) !=
                          (point[1] - polygon[index - 1][1]) * (polygon[(index + 1) % len(polygon)][0] - point[0])]
            faces.append({'bounds': bounds, 'areaPointsSquared': round(area, 2),
                          'center': [round((bounds[0] + bounds[2]) / 2, 2), round((bounds[1] + bounds[3]) / 2, 2)],
                          'boundary': simplified})
    return sorted(faces, key=lambda face: (face['bounds'][1], face['bounds'][0]))


def contains(bounds, point):
    return bounds[0] <= point[0] <= bounds[2] and bounds[1] <= point[1] <= bounds[3]


def inside(polygon, point):
    x, y = point
    return sum((a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]
               for a, b in zip(polygon, polygon[1:] + polygon[:1])) % 2 == 1


def discover(config):
    reviewed = config.get('reviewedSpaces', {})
    areas = facilities(config.get('facilities'))
    facility_source = json.loads(Path(config['facilities']).read_text()) if config.get('facilities', '').endswith('.json') else {}
    facility_records = facility_source.get('rooms', {})
    font = templates(config['vectorFontSamples']) if config.get('vectorFontSamples') else None
    located = set()
    labeled = set()
    floors = []
    for source in config['floors']:
        if source.get('sha256') and hashlib.sha256(Path(source['pdf']).read_bytes()).hexdigest() != source['sha256']:
            raise ValueError(f"{source['pdf']}: PDF changed; review discovery configuration")
        page = pymupdf.open(source['pdf'])[source.get('page', 1) - 1]
        faces = plan_faces(page, source.get('minimumLinePoints', 3), source.get('minimumAreaPointsSquared', 120),
                           source.get('maximumGapPoints', 18), source.get('maximumAreaPointsSquared', 15000), source.get('maximumStrokePoints', 0.1))
        bounds = source.get('planBounds')
        if bounds:
            faces = [face for face in faces if contains(bounds, face['center'])]
        labels = [{'room': word[4], 'point': [round((word[0] + word[2]) / 2, 2), round((word[1] + word[3]) / 2, 2)], 'source': 'pdf-text'}
                  for word in page.get_text('words') if word[4] in areas]
        if font:
            labels.extend(vector_labels(page, font, source['floor']))
        labels.extend({'room': room, 'point': item['point'], 'source': 'reviewed'} for room, item in reviewed.items() if item['floor'] == source['floor'])
        labels = list({(label['room'], *label['point']): label for label in labels}.values())
        labeled.update(label['room'] for label in labels)
        assigned = defaultdict(list)
        for label in labels:
            candidates = [index for index, face in enumerate(faces) if contains(face['bounds'], label['point']) and inside(face['boundary'], label['point'])]
            if candidates:
                best = min(candidates, key=lambda index: faces[index]['areaPointsSquared'])
                assigned[best].append(label)
        spaces = []
        for index, face in enumerate(faces):
            matching = assigned[index]
            room = matching[0]['room'] if len(matching) == 1 else None
            if room:
                located.add(room)
            review = reviewed.get(room, {}) if room else {}
            record = facility_records.get(room, {}) if room else {}
            official_use = record.get('roomUse')
            width = face['bounds'][2] - face['bounds'][0]
            depth = face['bounds'][3] - face['bounds'][1]
            family = f"{round(min(width, depth))}x{round(max(width, depth))}:{round(face['areaPointsSquared'] / 100)}"
            spaces.append({'id': f"{source['floor']}:space-{index + 1}", 'room': room, **face, 'familyCandidate': family,
                           'facilitiesSquareFeet': record.get('squareFeet'), 'facilitiesUse': official_use,
                           'use': review.get('use', 'common-or-support' if official_use and official_use != '900 RESIDENTIAL' else 'unknown'),
                           'evidence': review.get('evidence', []),
                           'review': 'ambiguous-labels' if len(matching) > 1 else 'unlabeled' if not room else 'use-unreviewed' if not review.get('use') else None})
        unmatched = [label for label in labels if label['room'] not in located]
        for label in unmatched:
            record = facility_records.get(label['room'], {})
            use = record.get('roomUse')
            spaces.append({'id': f"{source['floor']}:label-{label['room']}", 'room': label['room'],
                           'center': label['point'], 'bounds': None, 'boundary': None, 'areaPointsSquared': None,
                           'familyCandidate': None, 'facilitiesSquareFeet': record.get('squareFeet'), 'facilitiesUse': use,
                           'use': 'common-or-support' if use and use != '900 RESIDENTIAL' else 'unknown',
                           'evidence': [f"{label['source']} room label located, but no closed floor region was found."],
                           'review': 'geometry-pending'})
        floors.append({'floor': source['floor'], 'pdf': source['pdf'], 'page': source.get('page', 1), 'spaces': spaces,
                       'labelsWithoutEnclosure': unmatched})
    family_counts = defaultdict(set)
    for floor in floors:
        for space in floor['spaces']:
            if space['familyCandidate']:
                family_counts[space['familyCandidate']].add(space['id'])
    for floor in floors:
        for space in floor['spaces']:
            count = len(family_counts[space['familyCandidate']])
            space['familyCandidateCount'] = count
            if (space['room'] and space['facilitiesUse'] == '900 RESIDENTIAL' and space['use'] == 'unknown' and
                    count >= 4 and space['areaPointsSquared'] and space['areaPointsSquared'] >= 1000):
                space['suggestedUse'] = 'bedroom-candidate'
                space['evidence'].append(f'Repeated enclosure dimensions on these plans ({count} candidates); confirm door, window, storage, and use.')
            elif (space['room'] and space['boundary'] is None and space['facilitiesUse'] == '900 RESIDENTIAL'
                  and space['use'] == 'unknown' and 120 <= (space['facilitiesSquareFeet'] or 0) <= 350):
                space['suggestedUse'] = 'bedroom-candidate'
                space['evidence'].append('Bedroom-sized Facilities area and plan label, but no closed region; confirm room use and repair the enclosure.')
    unresolved = [space for floor in floors for space in floor['spaces'] if space['review']]
    scope = {room for room in areas if room[0] in {source['floor'] for source in config['floors']}}
    facilities_ledger = [{'room': room, 'floor': room[0], 'squareFeet': areas[room],
                          'facilitiesUse': facility_records.get(room, {}).get('roomUse'),
                          'planLabelLocated': room in labeled, 'enclosureLocated': room in located,
                          'review': 'plan-label-missing' if room not in labeled else 'geometry-pending' if room not in located else None}
                         for room in sorted(scope)]
    return {'buildingId': config['buildingId'], 'facilitiesAvailable': bool(areas), 'floors': floors,
            'facilitiesWithoutEnclosure': sorted(scope - located),
            'facilitiesWithoutPlanLabel': sorted(scope - labeled),
            'planRoomsWithoutFacilities': sorted(labeled - set(areas)) if areas else [],
            'facilitiesAreaSum': sum(areas.values()) if areas else None,
            'printedTotalSquareFeet': facility_source.get('printedTotalSquareFeet'),
            'facilitiesLedger': facilities_ledger,
            'reviewQueue': ([{'id': space['id'], 'room': space['room'], 'reason': space['review']} for space in unresolved] +
                            [{'id': room, 'room': room, 'reason': 'plan-label-missing'} for room in sorted(scope - labeled)])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config', help='Building JSON with floors, optional Facilities data and reviewed label coordinates')
    parser.add_argument('--out', help='Ledger path (default: building generated directory)')
    args = parser.parse_args()
    path = Path(args.config)
    from building_config import load
    config = load(path)
    result = discover(config)
    out = Path(args.out) if args.out else Path(config.get('ledger', path.parent / 'generated/space-ledger.json'))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + '\n')
    enclosed = sum(space['boundary'] is not None for floor in result['floors'] for space in floor['spaces'])
    print(f"{result['buildingId']}: {enclosed} enclosure candidates, "
          f"{len(result['facilitiesWithoutEnclosure'])} Facilities IDs without enclosure, "
          f"{len(result['facilitiesWithoutPlanLabel'])} without a plan label, {len(result['reviewQueue'])} review items -> {out}")


if __name__ == '__main__':
    main()
