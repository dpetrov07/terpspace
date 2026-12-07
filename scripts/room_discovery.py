"""Cross-check room labels, source reviews, and catalog entries for any residence hall."""
import re


def assess_unreviewed(room, square_feet, rules):
    """Apply building-supplied plan interpretations; area is only a review fallback."""
    matches = [rule for rule in rules if re.fullmatch(rule['pattern'], room)]
    if len(matches) > 1:
        raise ValueError(f'{room}: overlapping discovery rules')
    if matches:
        rule = matches[0]
        return {key: rule[key] for key in ('likelyUse', 'confidence', 'reason')}
    if square_feet < 100:
        return {'likelyUse': 'support-or-auxiliary', 'confidence': 'low',
                'reason': 'Small space without reviewed fixtures or door connectivity; inspect whether it is a bathroom, service room or attached compartment.'}
    if square_feet >= 300:
        return {'likelyUse': 'unknown', 'confidence': 'low',
                'reason': 'Large or irregular space without a reviewed bedroom-style entrance, window and closet; inspect the plan use label, fixtures and internal partitions.'}
    return {'likelyUse': 'unknown', 'confidence': 'low',
            'reason': 'Bedroom-sized space without a reviewed corridor door, exterior window and closet trace; inspect those plan features and any specialized fixtures.'}


def plan_vector_overlap(reference, candidate):
    """Fraction of exact thin-line PDF vectors shared by two aligned plan pages."""
    def segments(page):
        result = set()
        for drawing in page.get_drawings():
            if drawing['width'] is None or drawing['width'] > 0.1:
                continue
            for item in drawing['items']:
                if item[0] == 'l':
                    points = tuple(sorted((round(p.x, 2), round(p.y, 2)) for p in
                                          (value * page.rotation_matrix for value in item[1:3])))
                    result.add(points)
        return result
    source, target = segments(reference), segments(candidate)
    return round(len(source & target) / len(source), 4) if source else 0


def plan_text_labels(page, known_rooms=None):
    """Use searchable PDF text where available; vector-drawn labels need a separate review."""
    tokens = (word[4] for word in page.get_text('words'))
    return {token for token in tokens if re.fullmatch(r'\d{4}[A-Z]?', token)}


def coverage_gaps(areas, inventory, modeled, plan_labels=None):
    indexed = {entry['room']: entry for entry in inventory}
    labels = set().union(*(plan_labels or {}).values()) if plan_labels else set()
    return {
        'reviewedMissingCatalog': sorted(room for room, entry in indexed.items() if entry['roomUse']['status'] == 'likely-bedroom' and room not in modeled),
        'catalogWithoutReview': sorted(room for room in modeled if room not in indexed or indexed[room]['roomUse']['status'] != 'likely-bedroom'),
        'planLabelsMissingFacilities': sorted(labels - set(areas)),
        'planLabelsMissingReview': sorted(labels - set(indexed)),
        'unreviewedByFloor': {floor: sorted(room for room in areas if room.startswith(floor) and room not in indexed)
                              for floor in sorted({room[0] for room in areas})},
    }
