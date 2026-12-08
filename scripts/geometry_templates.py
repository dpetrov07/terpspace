"""Match generated room geometry for approximate planner templates."""
import math


def transformed_match(source, target, point_tolerance=0.05, area_tolerance=3):
    """Match the same room after a quarter turn or mirror, independent of wall IDs.

    Return the alignment only when walls, openings and built-ins all agree. Door
    handedness is deliberately room-specific and is checked by the source trace.
    """
    a, b = source['walls'], target['walls']
    if (len(a) != len(b) or len(source['openings']) != len(target['openings']) or
            len(source['fixtures']) != len(target['fixtures']) or
            len(source.get('interiorWalls', [])) != len(target.get('interiorWalls', []))):
        return None
    if source.get('attachedSpaces') or target.get('attachedSpaces'):
        return None
    if abs(source['areaCheck']['tracedSquareFeet'] - target['areaCheck']['tracedSquareFeet']) > area_tolerance:
        return None
    count = len(a)
    target_vertices = [wall['start'] for wall in b]

    def turn(point, mirror, turns):
        x, z = (-point['x'] if mirror else point['x']), point['z']
        for _ in range(turns):
            x, z = -z, x
        return {'x': x, 'z': z}

    def distance(p, q):
        return math.dist((p['x'], p['z']), (q['x'], q['z']))

    for mirror in (False, True):
        for turns in range(4):
            vertices = [turn(wall['start'], mirror, turns) for wall in a]
            dx = sum(v['x'] for v in target_vertices) / count - sum(v['x'] for v in vertices) / count
            dz = sum(v['z'] for v in target_vertices) / count - sum(v['z'] for v in vertices) / count
            vertices = [{'x': v['x'] + dx, 'z': v['z'] + dz} for v in vertices]
            for shift in range(count):
                vertex_index = lambda index: (shift - index if mirror else shift + index) % count
                if max(distance(v, target_vertices[vertex_index(i)]) for i, v in enumerate(vertices)) > point_tolerance:
                    continue
                wall_index = lambda index: (shift - index - 1 if mirror else shift + index) % count
                if any((wall.get('kind'), wall.get('height', 'default')) !=
                       (b[wall_index(i)].get('kind'), b[wall_index(i)].get('height', 'default'))
                       or abs(wall['thickness'] - b[wall_index(i)]['thickness']) > 0.04 for i, wall in enumerate(a)):
                    continue
                alignment = {'mirror': mirror, 'turns': turns, 'dx': dx, 'dz': dz, 'wallMap': {wall['id']: b[wall_index(i)]['id'] for i, wall in enumerate(a)}}

                def moved(point):
                    result = turn(point, mirror, turns)
                    return {'x': result['x'] + dx, 'z': result['z'] + dz}

                def moved_front(front):
                    if not front:
                        return None
                    vector = {'x+': {'x': 1, 'z': 0}, 'x-': {'x': -1, 'z': 0},
                              'z+': {'x': 0, 'z': 1}, 'z-': {'x': 0, 'z': -1}}[front]
                    direction = turn(vector, mirror, turns)
                    return ('x+' if direction['x'] > 0 else 'x-') if direction['x'] else ('z+' if direction['z'] > 0 else 'z-')

                def opening_center(opening, wall):
                    start, end = wall['start'], wall['end']
                    length = distance(start, end)
                    return {'x': start['x'] + (end['x'] - start['x']) * opening['offset'] / length,
                            'z': start['z'] + (end['z'] - start['z']) * opening['offset'] / length}

                target_by_id = {wall['id']: wall for wall in b}
                source_by_id = {wall['id']: wall for wall in a}
                remaining = list(target['openings'])
                matched_openings = []
                for opening in source['openings']:
                    center = moved(opening_center(opening, source_by_id[opening['wallId']]))
                    candidates = [other for other in remaining if other['wallId'] == alignment['wallMap'][opening['wallId']]
                                  and other['kind'] == opening['kind']
                                  and distance(center, opening_center(other, target_by_id[other['wallId']])) <= point_tolerance
                                  and bool(opening.get('doorLeaf')) == bool(other.get('doorLeaf'))
                                  and (not opening.get('doorLeaf') or abs(opening['doorLeaf']['width'] - other['doorLeaf']['width']) <= point_tolerance)
                                  and max(abs(opening[key] - other[key]) for key in ('width', 'bottom', 'height')) <= point_tolerance]
                    if not candidates:
                        break
                    chosen = min(candidates, key=lambda other: distance(center, opening_center(other, target_by_id[other['wallId']])))
                    remaining.remove(chosen)
                    matched_openings.append((opening, chosen))
                if len(matched_openings) != len(source['openings']):
                    continue
                remaining_fixtures = list(target['fixtures'])
                matched_fixtures = []
                for fixture in source['fixtures']:
                    center = moved(fixture)
                    width, depth = (fixture['depth'], fixture['width']) if turns % 2 else (fixture['width'], fixture['depth'])
                    candidates = [other for other in remaining_fixtures if fixture.get('kind') == other.get('kind')
                                  and moved_front(fixture.get('front')) == other.get('front')
                                  and distance(center, other) <= point_tolerance
                                  and abs(width - other['width']) <= point_tolerance
                                  and abs(depth - other['depth']) <= point_tolerance]
                    if not candidates:
                        break
                    chosen = min(candidates, key=lambda other: distance(center, other))
                    remaining_fixtures.remove(chosen)
                    matched_fixtures.append((fixture, chosen))
                if len(matched_fixtures) != len(source['fixtures']):
                    continue
                alignment['openingPairs'] = matched_openings
                alignment['fixturePairs'] = matched_fixtures
                return alignment
    return None


def transformed_geometry(source, target, match):
    """Canonical dimensions in target coordinates, with target IDs and door swing."""
    mirror, turns, dx, dz = (match[key] for key in ('mirror', 'turns', 'dx', 'dz'))

    def moved(point):
        x, z = (-point['x'] if mirror else point['x']), point['z']
        for _ in range(turns):
            x, z = -z, x
        return {'x': round(x + dx, 6), 'z': round(z + dz, 6)}

    mapped_walls = {}
    for wall in source['walls']:
        start, end = moved(wall['start']), moved(wall['end'])
        if mirror:
            start, end = end, start
        mapped_walls[match['wallMap'][wall['id']]] = {**wall, 'id': match['wallMap'][wall['id']], 'start': start, 'end': end}
    walls = [mapped_walls[wall['id']] for wall in target['walls']]
    wall_by_id = {wall['id']: wall for wall in walls}
    openings = []
    for canonical, original in match['openingPairs']:
        wall = wall_by_id[match['wallMap'][canonical['wallId']]]
        source_wall = next(item for item in source['walls'] if item['id'] == canonical['wallId'])
        length = math.dist(tuple(source_wall['start'].values()), tuple(source_wall['end'].values()))
        center = moved({'x': source_wall['start']['x'] + (source_wall['end']['x'] - source_wall['start']['x']) * canonical['offset'] / length,
                        'z': source_wall['start']['z'] + (source_wall['end']['z'] - source_wall['start']['z']) * canonical['offset'] / length})
        wall_length = math.dist(tuple(wall['start'].values()), tuple(wall['end'].values()))
        offset = ((center['x'] - wall['start']['x']) * (wall['end']['x'] - wall['start']['x']) +
                  (center['z'] - wall['start']['z']) * (wall['end']['z'] - wall['start']['z'])) / wall_length
        normalized = {**canonical, 'id': original['id'], 'wallId': wall['id'], 'offset': round(offset, 6)}
        if 'doorLeaf' in original:
            normalized['doorLeaf'] = {**original['doorLeaf'], 'width': canonical['doorLeaf']['width'],
                                      'hingeOffset': round(original['doorLeaf']['hingeOffset'] + offset - original['offset'], 6)}
        openings.append(normalized)
    fixtures = []
    for canonical, original in match['fixturePairs']:
        center = moved(canonical)
        width, depth = (canonical['depth'], canonical['width']) if turns % 2 else (canonical['width'], canonical['depth'])
        fixtures.append({**canonical, 'id': original['id'], 'name': original['name'],
                         **({'front': original['front']} if 'front' in original else {}),
                         'x': center['x'], 'z': center['z'], 'width': width, 'depth': depth})
    result = {**target, 'walls': walls, 'openings': openings, 'fixtures': fixtures}
    if (source.get('interiorWalls') and len(source['interiorWalls']) == len(source['fixtures'])
            and len(target.get('interiorWalls', [])) == len(target['fixtures'])):
        source_parts = {fixture['id']: wall for fixture, wall in zip(source['fixtures'], source['interiorWalls'])}
        target_parts = {fixture['id']: wall for fixture, wall in zip(target['fixtures'], target['interiorWalls'])}
        result['interiorWalls'] = [{**source_parts[canonical['id']], 'id': target_parts[original['id']]['id'],
                                    'start': moved(source_parts[canonical['id']]['start']),
                                    'end': moved(source_parts[canonical['id']]['end'])}
                                   for canonical, original in match['fixturePairs']]
    return result


def centered_opening(opening, wall, tolerance=0.065):
    """Remove small drafting offsets without changing the leaf's handedness."""
    result = {**opening}
    length = math.dist((wall['start']['x'], wall['start']['z']), (wall['end']['x'], wall['end']['z']))
    shift = length / 2 - opening['offset']
    if abs(shift) <= tolerance:
        result['offset'] = round(length / 2, 6)
        if opening.get('doorLeaf'):
            result['doorLeaf'] = {**opening['doorLeaf'], 'hingeOffset': round(opening['doorLeaf']['hingeOffset'] + shift, 6)}
    return result


def compatible(source, target, point_tolerance=0.13, area_tolerance=8):
    if source.get('attachedSpaces') or target.get('attachedSpaces'):
        return False
    if [wall['id'] for wall in source['walls']] != [wall['id'] for wall in target['walls']]:
        return False
    if [(wall.get('kind'), wall.get('height', 'default')) for wall in source['walls']] != [(wall.get('kind'), wall.get('height', 'default')) for wall in target['walls']]:
        return False
    def opening_role(o):
        leaf = o.get('doorLeaf')
        return o['id'], o['kind'], o['wallId'], (leaf['hingeOffset'] > o['offset'], leaf['openAngleDegrees']) if leaf else None
    if [opening_role(o) for o in source['openings']] != [opening_role(o) for o in target['openings']]:
        return False
    if [(f['id'], f.get('kind'), f.get('front')) for f in source['fixtures']] != [(f['id'], f.get('kind'), f.get('front')) for f in target['fixtures']]:
        return False
    if abs(source['areaCheck']['tracedSquareFeet'] - target['areaCheck']['tracedSquareFeet']) > area_tolerance:
        return False
    if any(math.dist(tuple(a['start'].values()), tuple(b['start'].values())) > point_tolerance for a, b in zip(source['walls'], target['walls'])):
        return False
    if any(max(abs(a[key] - b[key]) for key in ('offset', 'width', 'bottom', 'height')) > point_tolerance for a, b in zip(source['openings'], target['openings'])):
        return False
    if any(max(abs(a[key] - b[key]) for key in ('x', 'z', 'width', 'depth')) > point_tolerance for a, b in zip(source['fixtures'], target['fixtures'])):
        return False
    return True


def template_groups(geometry, preferred=()):
    """Keep trusted representatives, then use the room closest to each remaining group's median area."""
    remaining = set(geometry)
    groups = []
    for seed in [*preferred, *sorted(remaining)]:
        if seed not in remaining:
            continue
        candidates = {room for room in remaining if compatible(geometry[seed], geometry[room])}
        if seed not in preferred and len(candidates) > 1:
            median = sorted(geometry[room]['areaCheck']['tracedSquareFeet'] for room in candidates)[len(candidates) // 2]
            seed = min(candidates, key=lambda room: (abs(geometry[room]['areaCheck']['tracedSquareFeet'] - median), room))
            candidates = {room for room in remaining if compatible(geometry[seed], geometry[room])}
        if len(candidates) > 1:
            groups.append((seed, sorted(candidates)))
            remaining -= candidates
    return groups


def transformed_template_groups(geometry, preferred=()):
    """Group reviewed rooms by canonical dimensions across orientation changes."""
    remaining = set(geometry)
    groups = []
    for seed in [*preferred, *sorted(remaining)]:
        if seed not in remaining:
            continue
        members = {room: transformed_match(geometry[seed], geometry[room]) for room in sorted(remaining)}
        members = {room: match for room, match in members.items() if match}
        if len(members) > 1:
            groups.append((seed, members))
            remaining -= members.keys()
    return groups
