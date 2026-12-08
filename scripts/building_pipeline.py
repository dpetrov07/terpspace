#!/usr/bin/env python3
"""Generate a building's space ledger and any reviewed room catalog."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

from space_discovery import discover


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config')
    parser.add_argument('--partial', action='store_true', help='Build reviewed rooms while unresolved bedroom candidates remain in the ledger')
    args = parser.parse_args()
    path = Path(args.config)
    config = json.loads(path.read_text())
    ledger = discover(config)
    output = Path(config.get('ledger', str(path.with_name('space-ledger.json'))))
    content = json.dumps(ledger, indent=2) + '\n'
    if not output.exists() or output.read_text() != content:
        output.write_text(content)
    enclosed = sum(space['boundary'] is not None for floor in ledger['floors'] for space in floor['spaces'])
    candidates = [space for floor in ledger['floors'] for space in floor['spaces'] if space.get('suggestedUse') == 'bedroom-candidate']
    print(f"{config['buildingId']}: {enclosed} enclosures, {len(candidates)} bedroom leads, "
          f"{len(ledger['facilitiesWithoutPlanLabel'])} Facilities IDs without a plan label, "
          f"{len(ledger['facilitiesWithoutEnclosure'])} without a closed region; ledger: {output}")
    if not config.get('inventory'):
        print('No reviewed inventory configured; discovery only. Room use and geometry remain in the ledger.')
        return
    inventory = json.loads(Path(config['inventory']).read_text())['rooms']
    reviewed = {entry['room']: entry for entry in inventory}
    pending = sorted({space['room'] or space['id'] for space in candidates
                      if not space['room'] or space['room'] not in reviewed or
                      reviewed[space['room']]['roomUse']['status'] not in ('likely-bedroom', 'excluded', 'attached-auxiliary')})
    if pending and not args.partial:
        raise SystemExit(f"Review likely bedrooms before catalog generation ({len(pending)}): {', '.join(pending[:20])}"
                         + (' ...' if len(pending) > 20 else ''))
    subprocess.run([sys.executable, 'scripts/room_pipeline.py', '--config', str(path), 'build', '--no-preview'], check=True)
    if pending:
        print(f'Partial catalog: {len(pending)} bedroom leads still need review; see {output}')


if __name__ == '__main__':
    main()
