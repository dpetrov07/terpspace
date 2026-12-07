"""Match generated room geometry for approximate planner templates."""
import math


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
