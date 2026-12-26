"""Publish reviewed room types using plan geometry stripped of private source metadata."""
import json
from pathlib import Path
from types import SimpleNamespace

from plan_geometry import convert


def format_geometry(value, level=0):
    if isinstance(value, dict) and 'id' in value and any(key in value for key in ('start', 'wallId', 'x')):
        return json.dumps(value)
    if isinstance(value, dict):
        entries = [f'{json.dumps(key)}: {format_geometry(item, level + 1)}' for key, item in value.items()]
        left, right = '{', '}'
    elif isinstance(value, list):
        entries = [format_geometry(item, level + 1) for item in value]
        left, right = '[', ']'
    else:
        return json.dumps(value, ensure_ascii=False)
    indent = '  ' * (level + 1)
    return left + ('\n' + indent + (',\n' + indent).join(entries) + '\n' + indent[:-2] if entries else '') + right


def open_closets(geometry):
    """Keep the jambs of a wardrobe but remove its leaf, header and threshold."""
    partitions = {wall['id']: wall for wall in geometry.get('interiorWalls', [])}
    for opening in geometry['openings']:
        if not opening.get('closetDoor'):
            continue
        wall = partitions.pop(opening['wallId'])
        a, b = wall['start'], wall['end']
        length = ((b['x'] - a['x']) ** 2 + (b['z'] - a['z']) ** 2) ** .5

        def point(distance):
            return {axis: round(a[axis] + (b[axis] - a[axis]) * distance / length, 6) for axis in ('x', 'z')}

        left = opening['offset'] - opening['width'] / 2
        right = opening['offset'] + opening['width'] / 2
        for suffix, start, end in [('a', 0, left), ('b', right, length)]:
            if end - start > .001:
                key = wall['id'] + '-' + suffix
                partitions[key] = {**wall, 'id': key, 'start': point(start), 'end': point(end)}
    geometry['interiorWalls'] = list(partitions.values())
    geometry['openings'] = [o for o in geometry['openings'] if not o.get('closetDoor')]


def open_wardrobe(geometry):
    """Join the clear wardrobe opening to the adjacent walls with a full-depth divider."""
    bay = next(f for f in geometry['fixtures'] if not f.get('kind'))
    front = bay['front']
    axis = front[0]
    across = 'x' if axis == 'z' else 'z'
    depth = 'depth' if axis == 'z' else 'width'
    width = 'width' if axis == 'z' else 'depth'
    direction = 1 if front[1] == '+' else -1
    back = round(bay[axis] - direction * bay[depth] / 2, 6)
    face = round(bay[axis] + direction * bay[depth] / 2, 6)
    thickness = .127
    walls = geometry['walls']
    partitions = []
    for side in (-1, 1):
        edge = bay[across] + side * bay[width] / 2
        # Where the room itself forms the side, a second wall would project into the wardrobe.
        if any(abs(w['start'][across] - edge) < .001 and abs(w['end'][across] - edge) < .001
               and min(w['start'][axis], w['end'][axis]) <= min(back, face) + .001
               and max(w['start'][axis], w['end'][axis]) >= max(back, face) - .001 for w in walls):
            continue
        center = edge + side * thickness / 2
        # Align the divider with any existing return at the back of the bay.
        for wall in walls:
            a, b = wall['start'], wall['end']
            if abs(a[across] - b[across]) < .001 and abs(a[across] - edge) < thickness and (
                    abs(a[axis] - back) < .001 or abs(b[axis] - back) < .001):
                center = a[across] - side * thickness / 2
                break
        center = round(center, 6)
        partitions.append({'id': 'wardrobe-left' if side == -1 else 'wardrobe-right', 'kind': 'interior', 'thickness': thickness,
                           'start': {axis: back, across: center}, 'end': {axis: face, across: center}})
    geometry['interiorWalls'] = partitions


def close_perimeter(geometry):
    """Bridge short breaks where separate room faces meet along the suite perimeter."""
    outline = geometry.get('floorOutline')
    if not outline:
        return
    walls = [wall for space in [geometry, *geometry.get('attachedSpaces', [])]
             for wall in space['walls'] if wall.get('render') is not False]
    # Keep openings on the parent walls, and close only the short runs between faces.
    joins = geometry.setdefault('interiorWalls', [])
    walls.extend(wall for wall in joins if wall.get('kind') == 'physical')
    for index, (a, b) in enumerate(zip(outline, outline[1:] + outline[:1])):
        axis, cross = ('x', 'z') if a['z'] == b['z'] else ('z', 'x')
        low, high = sorted((a[axis], b[axis]))
        spans = []
        for wall in walls:
            start, end = wall['start'], wall['end']
            if start[cross] != a[cross] or end[cross] != a[cross]:
                # A perpendicular interior return at the perimeter already fills its thickness.
                if (wall.get('kind') == 'interior' and start[axis] == end[axis]
                        and low <= start[axis] <= high
                        and min(start[cross], end[cross]) <= a[cross] <= max(start[cross], end[cross])):
                    direction = (1 if end[cross] > start[cross] else -1) * (1 if axis == 'x' else -1)
                    edge = max(low, min(high, start[axis] + direction * wall['thickness']))
                    # The adjacent face meets this return in the renderer. Don't add a second strip.
                    for neighbor in walls:
                        if neighbor['start'][cross] != a[cross] or neighbor['end'][cross] != a[cross]:
                            continue
                        for point in (neighbor['start'], neighbor['end']):
                            if 0 < direction * (point[axis] - edge) < .03175:
                                edge = point[axis]
                    spans.append(tuple(sorted((start[axis], edge))))
                continue
            left, right = sorted((start[axis], end[axis]))
            if right > low and left < high:
                spans.append((max(low, left), min(high, right)))
        cursor = low
        for left, right in sorted(spans) + [(high, high)]:
            if left - cursor > .001:
                # A service shaft can already cover the whole break at the slab edge.
                if any(
                        w['thickness'] >= left - cursor - .001 and
                        min(w['start'][cross], w['end'][cross]) <= a[cross] <= max(w['start'][cross], w['end'][cross]) and
                        abs(w['start'][axis] - (cursor + left) / 2) < .001 for w in joins):
                    cursor = max(cursor, right)
                    continue
                if left - cursor > .4:
                    raise ValueError('Missing suite perimeter wall; review the slab outline')
                start, end = (cursor, left) if a[axis] < b[axis] else (left, cursor)
                joins.append({
                    'id': f'join-{index}-{len(joins)}',
                    'start': {**a, axis: start}, 'end': {**a, axis: end},
                    'kind': 'physical', 'thickness': .03175,
                })
            cursor = max(cursor, right)


def publish(config, config_path):
    catalog_path = Path('src/data/public-halls.json')
    hall = {'id': config['buildingId'], 'name': config['name'], 'representatives': {}}
    for room_type, spec in config['representatives'].items():
        trace_path = config_path.parent / 'reviewed' / spec['trace']
        geometry = convert(SimpleNamespace(trace=trace_path, out=None, preview=None, rectangle=spec.get("rectangle")))
        if not config.get('closetDoors'):
            open_closets(geometry)
        if spec.get('openWardrobe'):
            open_wardrobe(geometry)
        close_perimeter(geometry)
        room = {key: geometry[key] for key in ('walls', 'openings', 'fixtures', 'interiorWalls', 'floorOutline') if key in geometry}
        for index, space in enumerate(geometry.get('attachedSpaces', []), 1):
            room.setdefault('attachedSpaces', []).append({
                'roomNumber': f'{space["kind"]}-{index}',
                **{key: space[key] for key in ('kind', 'walls', 'fixtures', 'tracedSquareFeet')},
            })
        hall['representatives'][room_type] = {'description': spec['description'], **room}

    # Keep other halls' formatting and geometry intact when updating one entry.
    catalog = catalog_path.read_text()
    decoder = json.JSONDecoder()
    cursor = catalog.index('[') + 1
    entries = {}
    while True:
        while catalog[cursor].isspace() or catalog[cursor] == ',':
            cursor += 1
        if catalog[cursor] == ']':
            break
        entry, end = decoder.raw_decode(catalog, cursor)
        entries[entry['id']] = catalog[cursor:end]
        cursor = end
    entries[hall['id']] = format_geometry(hall, level=1)
    catalog_path.write_text('[\n  ' + ',\n  '.join(entries.values()) + '\n]\n')

    index = [{'id': h['id'], 'name': h['name'], 'types': list(h.get('representatives', ['double', 'single']))}
             for h in json.loads(catalog_path.read_text())]
    catalog_path.with_name('hall-index.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n')
