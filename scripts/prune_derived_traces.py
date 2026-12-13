#!/usr/bin/env python3
"""Move reproducible Pyon-Chen leaf traces out of tracked review data."""
import argparse
import json
import tempfile
from pathlib import Path

from room_template import derive


def comparable(trace):
    trace.pop('reportedArea', None)
    for space in trace.get('attachedSpaces', []):
        space.pop('reportedArea', None)
    return trace


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    root = Path('floor_plans/pyon-chen')
    inventory_path = root / 'inventory.json'
    inventory = json.loads(inventory_path.read_text())
    areas = json.loads((root / 'facilities.json').read_text())['squareFeetByRoom']
    templates = {entry['template'] for entry in inventory['rooms'] if 'template' in entry}
    matches, retained = [], []
    with tempfile.TemporaryDirectory() as temp:
        for entry in inventory['rooms']:
            if 'template' not in entry or entry['trace'] in templates:
                continue
            original = Path(entry['trace'])
            if not original.exists():
                continue
            candidate = Path(temp) / original.name
            try:
                derive({**entry, 'trace': str(candidate)}, inventory, areas)
                same = comparable(json.loads(candidate.read_text())) == comparable(json.loads(original.read_text()))
            except (ValueError, KeyError, IndexError) as error:
                retained.append((entry['room'], str(error)))
                continue
            if same:
                matches.append((entry, original))
            else:
                retained.append((entry['room'], 'regenerated trace differs'))
    if args.apply:
        for entry, original in matches:
            entry['trace'] = str(root / 'generated/traces' / original.name)
            original.unlink()
        inventory_path.write_text(json.dumps(inventory, indent=2) + '\n')
    print(f'{len(matches)} reproducible leaf traces {"moved to generated/" if args.apply else "eligible for pruning"}; '
          f'{len(retained)} retained after comparison; {len(templates)} template sources retained')
    if retained:
        print('Retained examples: ' + ', '.join(f'{room} ({reason})' for room, reason in retained[:8]))


if __name__ == '__main__':
    main()
